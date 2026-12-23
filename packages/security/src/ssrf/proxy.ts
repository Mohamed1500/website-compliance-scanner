import type { LookupAddress } from 'node:dns';
import { createServer, type IncomingMessage, request, type ServerResponse } from 'node:http';
import { type AddressInfo, connect, type LookupFunction, type Socket } from 'node:net';
import { type Duplex, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { SsrfError, type SsrfReason } from './errors.ts';
import { type GuardOptions, parseUrl, portOf, resolvePublic } from './guard.ts';
import { SCAN_LIMITS } from './limits.ts';

export interface ProxyOptions extends GuardOptions {
  maxTotalBytes?: number;
  maxDurationMs?: number;
  /** Alleen voor tests. */
  dial?: (addresses: LookupAddress[], port: number) => Socket;
}

export interface FilteringProxy {
  /** Voor `launch({ proxy: { server } })`. */
  readonly server: string;
  /** Geweigerde verbindingen (hoogstens 100), ook van redirects en subresources. */
  readonly refused: readonly { host: string; reason: SsrfReason }[];
  /** Ingevuld als een limiet de scan gestopt heeft. */
  readonly stoppedBy: 'size' | 'time' | null;
  close(): Promise<void>;
}

const MAX_REFUSED = 100;
const CONNECT_TIMEOUT_MS = 10_000;
/** Gelden alleen tussen twee buren, dus een proxy stuurt ze niet door. */
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

/**
 * Proxy waar de browser al zijn verkeer door stuurt. Elke verbinding wordt hier opnieuw
 * gecontroleerd, dus ook elke stap van een redirect. Maak één proxy per scan.
 */
export async function startFilteringProxy(options: ProxyOptions = {}): Promise<FilteringProxy> {
  const maxTotalBytes = options.maxTotalBytes ?? SCAN_LIMITS.totalBytes;
  const dial = options.dial ?? dialAddresses;
  const refused: { host: string; reason: SsrfReason }[] = [];
  const sockets = new Set<Duplex>();
  let stoppedBy: FilteringProxy['stoppedBy'] = null;
  let totalBytes = 0;

  function track<T extends Duplex>(socket: T): T {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    if (stoppedBy) socket.destroy();
    return socket;
  }

  function stop(limit: 'size' | 'time'): void {
    stoppedBy ??= limit;
    for (const socket of sockets) socket.destroy();
  }

  function countBytes(): Transform {
    return new Transform({
      transform(chunk: Buffer, _encoding, done) {
        totalBytes += chunk.length;
        if (totalBytes > maxTotalBytes) {
          stop('size');
          done(new Error('Limiet bereikt'));
        } else {
          done(null, chunk);
        }
      },
    });
  }

  /** De enige plaats waar een verbinding naar buiten vertrekt. */
  async function open(target: string): Promise<{ url: URL; socket: Socket }> {
    try {
      const url = parseUrl(target, options);
      const addresses = await resolvePublic(url, options);
      const socket = track(dial(addresses, portOf(url)));
      socket.setTimeout(CONNECT_TIMEOUT_MS, () => socket.destroy());
      socket.once('connect', () => socket.setTimeout(0));
      return { url, socket };
    } catch (error) {
      if (error instanceof SsrfError && refused.length < MAX_REFUSED) {
        const host = URL.canParse(target) ? new URL(target).host : 'ongeldig';
        refused.push({ host, reason: error.reason });
      }
      throw error;
    }
  }

  /** http:// : de browser stuurt de volledige URL. */
  async function forward(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const { url, socket } = await open(req.url ?? '');
      const upstream = request({
        createConnection: () => socket,
        method: req.method,
        path: url.pathname + url.search,
        headers: ['Host', url.host, 'Connection', 'close', ...endToEnd(req.rawHeaders, 'host')],
      });
      res.on('close', () => upstream.destroy());
      const response = new Promise<IncomingMessage>((resolve, reject) => {
        upstream.on('response', resolve).on('error', reject);
      });
      req.on('error', () => upstream.destroy()).pipe(upstream);

      const incoming = await response;
      res.sendDate = false;
      res.writeHead(incoming.statusCode ?? 502, endToEnd(incoming.rawHeaders));
      await pipeline(incoming, countBytes(), res);
    } catch {
      // Geen foutpagina sturen: de scanner zou die anders als de echte pagina scannen.
      req.socket.destroy();
    }
  }

  /** https:// en WebSockets: de browser vraagt een tunnel naar host:poort. */
  async function tunnel(req: IncomingMessage, client: Duplex, head: Buffer): Promise<void> {
    try {
      const { socket } = await open(`https://${req.url}`);
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve).once('close', () => reject(new Error('Geen verbinding')));
      });
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length > 0) socket.write(head);
      await Promise.all([pipeline(client, socket), pipeline(socket, countBytes(), client)]);
    } catch {
      if (client.writable) client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      else client.destroy();
    }
  }

  const server = createServer((req, res) => void forward(req, res));
  server.on('connection', track);
  server.on('connect', (req, client, head) => void tunnel(req, client, head));
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', resolve);
  });
  const timer = setTimeout(() => stop('time'), options.maxDurationMs ?? SCAN_LIMITS.totalMs);

  return {
    server: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    refused,
    get stoppedBy() {
      return stoppedBy;
    },
    close() {
      clearTimeout(timer);
      return new Promise((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      });
    },
  };
}

/** `lookup` geeft de al gecontroleerde adressen terug, dus er is geen tweede DNS-opzoeking. */
function dialAddresses(addresses: LookupAddress[], port: number): Socket {
  const lookup: LookupFunction = (_hostname, _options, callback) => callback(null, addresses);
  return connect({ host: 'gecontroleerd.invalid', port, lookup, autoSelectFamily: true });
}

/** Behoudt dubbele headers en hun volgorde: die hebben we nodig voor de headercontrole (#8). */
function endToEnd(rawHeaders: string[], ...skip: string[]): string[] {
  const kept: string[] = [];
  for (let i = 0; i + 1 < rawHeaders.length; i += 2) {
    const [name = '', value = ''] = rawHeaders.slice(i, i + 2);
    const lower = name.toLowerCase();
    if (!HOP_BY_HOP.has(lower) && !skip.includes(lower)) kept.push(name, value);
  }
  return kept;
}

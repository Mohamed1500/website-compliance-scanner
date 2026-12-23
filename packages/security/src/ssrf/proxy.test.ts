import type { LookupAddress } from 'node:dns';
import { createServer, type IncomingMessage, type RequestListener, request } from 'node:http';
import { type AddressInfo, connect, isIP } from 'node:net';
import { text } from 'node:stream/consumers';
import { afterEach, expect, test } from 'vitest';
import { type FilteringProxy, type ProxyOptions, startFilteringProxy } from './proxy.ts';
import { FAKE_DNS, SSRF_TESTREEKS } from './testreeks.ts';

const cleanups: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

/** Lokale server die in de tests de rol van een publieke website speelt. */
async function startSite(listener: RequestListener): Promise<number> {
  const server = createServer(listener);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  cleanups.push(async () => {
    server.closeAllConnections();
    server.close();
  });
  return (server.address() as AddressInfo).port;
}

/** `dialed` toont met welk IP de proxy echt zou verbinden. De verbinding zelf gaat naar `sitePort`. */
async function startProxy(sitePort: number, options: ProxyOptions = {}) {
  const dialed: string[] = [];
  const proxy = await startFilteringProxy({
    resolve: async (host) => toAddresses(FAKE_DNS[host] ?? []),
    dial: (addresses) => {
      dialed.push(...addresses.map(({ address }) => address));
      return connect(sitePort, '127.0.0.1');
    },
    ...options,
  });
  cleanups.push(() => proxy.close());
  return { proxy, dialed };
}

function toAddresses(ips: string[]): LookupAddress[] {
  return ips.map((address) => ({ address, family: isIP(address) }));
}

function get(proxy: FilteringProxy, url: string, headers = {}): Promise<IncomingMessage> {
  const { hostname, port } = new URL(proxy.server);
  return new Promise((resolve, reject) => {
    request({ hostname, port, path: url, headers, agent: false })
      .on('response', resolve)
      .on('error', reject)
      .end();
  });
}

function openTunnel(proxy: FilteringProxy, authority: string): Promise<number> {
  const { hostname, port } = new URL(proxy.server);
  return new Promise((resolve, reject) => {
    request({ hostname, port, method: 'CONNECT', path: authority, agent: false })
      .on('connect', (res, socket) => {
        socket.destroy();
        resolve(res.statusCode ?? 0);
      })
      .on('error', reject)
      .end();
  });
}

test('stuurt een publieke pagina door, met dubbele headers', async () => {
  let received: IncomingMessage | undefined;
  const site = await startSite((req, res) => {
    received = req;
    res.writeHead(200, ['X-Test', 'a', 'X-Test', 'b']).end('hallo');
  });
  const { proxy, dialed } = await startProxy(site);

  const res = await get(proxy, 'http://publiek.test/pad?q=1', { Host: 'intern.test' });

  expect(await text(res)).toBe('hallo');
  expect(res.rawHeaders.filter((h) => h === 'X-Test')).toHaveLength(2);
  expect(received?.url).toBe('/pad?q=1');
  expect(received?.headers.host).toBe('publiek.test');
  expect(dialed).toEqual(['93.184.215.14']);
  expect(await openTunnel(proxy, 'publiek.test:443')).toBe(200);
});

test('weigert de hele testreeks, als pagina en als tunnel', async () => {
  const site = await startSite((_req, res) => res.end('lek'));
  const { proxy, dialed } = await startProxy(site);
  const targets = SSRF_TESTREEKS.map(([url]) => url).filter((url) => url.startsWith('http'));

  for (const url of targets) {
    // Dit teken mag niet in een HTTP-aanvraag staan. De browser zet het zelf om.
    if (url.includes('。')) continue;
    await expect(get(proxy, url), url).rejects.toThrow();
    const authority = url.split('/')[2] ?? '';
    const withPort = /:\d+$/.test(authority) ? authority : `${authority}:443`;
    expect(await openTunnel(proxy, withPort), url).toBe(403);
  }
  expect(dialed).toEqual([]);
});

test.each(['http://127.0.0.1/', 'http://169.254.169.254/latest/meta-data/'])(
  'weigert een redirect van een publieke site naar %s',
  async (location) => {
    const site = await startSite((_req, res) => res.writeHead(302, { Location: location }).end());
    const { proxy, dialed } = await startProxy(site);

    const first = await get(proxy, 'http://publiek.test/');
    expect(first.statusCode).toBe(302);
    // De browser volgt de redirect via dezelfde proxy.
    await expect(get(proxy, first.headers.location ?? '')).rejects.toThrow();

    expect(dialed).toEqual(['93.184.215.14']);
    expect(proxy.refused).toEqual([{ host: new URL(location).host, reason: 'private-address' }]);
  },
);

test('DNS-rebinding: één opzoeking per verbinding, en elke verbinding opnieuw gecontroleerd', async () => {
  const answers = ['93.184.215.14', '127.0.0.1'];
  let lookups = 0;
  const site = await startSite((_req, res) => res.end('ok'));
  const { proxy, dialed } = await startProxy(site, {
    resolve: async () => toAddresses([answers[lookups++] ?? '']),
  });

  expect(await text(await get(proxy, 'http://rebind.test/'))).toBe('ok');
  expect(lookups).toBe(1);
  await expect(get(proxy, 'http://rebind.test/')).rejects.toThrow();
  expect(dialed).toEqual(['93.184.215.14']);
});

test('stopt als alle antwoorden samen te groot zijn', async () => {
  const site = await startSite((_req, res) => res.end('x'.repeat(600)));
  const { proxy } = await startProxy(site, { maxTotalBytes: 1_000 });

  expect(await text(await get(proxy, 'http://publiek.test/'))).toHaveLength(600);
  await expect(get(proxy, 'http://publiek.test/').then(text)).rejects.toThrow();
  expect(proxy.stoppedBy).toBe('size');
  await expect(get(proxy, 'http://publiek.test/')).rejects.toThrow();
});

test('stopt als de scan te lang duurt', async () => {
  const site = await startSite(() => {}); // antwoordt nooit
  const { proxy } = await startProxy(site, { maxDurationMs: 100 });

  await expect(get(proxy, 'http://publiek.test/')).rejects.toThrow();
  expect(proxy.stoppedBy).toBe('time');
});

test('de echte verbinding bereikt alleen de toegelaten testsite', async () => {
  const site = await startSite((_req, res) => res.end('testsite'));
  const other = await startSite((_req, res) => res.end('lek'));
  const proxy = await startFilteringProxy({ allowedTestsite: `127.0.0.1:${site}` });
  cleanups.push(() => proxy.close());

  expect(await text(await get(proxy, `http://127.0.0.1:${site}/`))).toBe('testsite');
  await expect(get(proxy, `http://127.0.0.1:${other}/`)).rejects.toThrow();
});

import { promises as dns, type LookupAddress } from 'node:dns';
import { isIP } from 'node:net';
import { isPublicAddress } from './address.ts';
import { SsrfError } from './errors.ts';

export type Resolver = (hostname: string) => Promise<LookupAddress[]>;

export interface GuardOptions {
  /** Uitzondering voor onze eigen testsite, bv. `127.0.0.1:4000`. Zie `testsiteFromEnv`. */
  allowedTestsite?: string | null;
  /** Alleen voor tests. */
  resolve?: Resolver;
}

const ALLOWED_PORTS = new Set([80, 443]);
const DNS_TIMEOUT_MS = 5_000;
const MAX_URL_LENGTH = 2_048;

const systemResolver: Resolver = (hostname) => dns.lookup(hostname, { all: true });

export function portOf(url: URL): number {
  return Number(url.port || (url.protocol === 'https:' ? 443 : 80));
}

/** Controleert de URL zelf, zonder DNS. `new URL` zet notaties als 0x7f.1 en 2130706433 al om naar 127.0.0.1. */
export function parseUrl(input: string, options: GuardOptions = {}): URL {
  if (input.length > MAX_URL_LENGTH || !URL.canParse(input)) throw new SsrfError('invalid-url');
  const url = new URL(input);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new SsrfError('scheme');
  if (url.username || url.password) throw new SsrfError('credentials');
  if (!isTestsite(url, options) && !ALLOWED_PORTS.has(portOf(url))) throw new SsrfError('port');
  return url;
}

/**
 * Geeft de gecontroleerde IP-adressen van de host. Verbind alleen met deze adressen en zoek de
 * hostnaam niet opnieuw op: het antwoord kan intussen veranderd zijn (DNS-rebinding).
 */
export async function resolvePublic(
  url: URL,
  options: GuardOptions = {},
): Promise<LookupAddress[]> {
  if (isTestsite(url, options)) return [{ address: '127.0.0.1', family: 4 }];

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const family = isIP(host);
  const addresses = family
    ? [{ address: host, family }]
    : await lookupWithTimeout(host, options.resolve ?? systemResolver);

  if (addresses.length === 0) throw new SsrfError('dns-failed');
  // Eén intern adres is genoeg om te weigeren.
  if (!addresses.every(({ address }) => isPublicAddress(address))) {
    throw new SsrfError('private-address');
  }
  return addresses;
}

/** Controle vóór de scan. Open daarna de teruggegeven URL, niet de oorspronkelijke tekst. */
export async function assertScannableUrl(input: string, options: GuardOptions = {}): Promise<URL> {
  const url = parseUrl(input, options);
  await resolvePublic(url, options);
  return url;
}

/** Leest SSRF_ALLOW_TESTSITE. Weigert te starten als die in productie staat of niet naar 127.0.0.1 wijst. */
export function testsiteFromEnv(env: NodeJS.ProcessEnv = process.env): string | null {
  const value = env.SSRF_ALLOW_TESTSITE;
  if (!value) return null;
  if (env.NODE_ENV === 'production') {
    throw new Error('SSRF_ALLOW_TESTSITE mag niet ingesteld zijn in productie');
  }
  if (!/^127\.0\.0\.1:[1-9]\d{0,4}$/.test(value)) {
    throw new Error('SSRF_ALLOW_TESTSITE moet de vorm 127.0.0.1:poort hebben');
  }
  return value;
}

function isTestsite(url: URL, { allowedTestsite }: GuardOptions): boolean {
  return !!allowedTestsite && `${url.hostname}:${portOf(url)}` === allowedTestsite;
}

async function lookupWithTimeout(host: string, resolve: Resolver): Promise<LookupAddress[]> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('DNS-timeout')), DNS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([resolve(host), timeout]);
  } catch {
    throw new SsrfError('dns-failed');
  } finally {
    clearTimeout(timer);
  }
}

export type InvalidUrlReason = 'invalid' | 'protocol' | 'credentials' | 'too-long';

export class InvalidUrlError extends Error {
  readonly reason: InvalidUrlReason;

  constructor(reason: InvalidUrlReason) {
    super(`Ongeldige URL: ${reason}`);
    this.name = 'InvalidUrlError';
    this.reason = reason;
  }
}

export const MAX_URL_LENGTH = 2048;

/**
 * Maakt van een ingegeven URL de vaste sleutel van een target.
 * Dit is geen SSRF-controle: lokale en private adressen komen hier gewoon door.
 */
export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  // Vooraf, want de verwerking hieronder is traag bij heel lange invoer
  if (trimmed.length > MAX_URL_LENGTH) throw new InvalidUrlError('too-long');

  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    throw new InvalidUrlError('invalid');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new InvalidUrlError('protocol');
  if (url.username || url.password) throw new InvalidUrlError('credentials');

  url.hash = '';
  // Een lege query (`/pad?`) verwijdert ook het vraagteken
  if (url.search === '') url.search = '';
  if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '');

  if (url.href.length > MAX_URL_LENGTH) throw new InvalidUrlError('too-long');
  return url.href;
}

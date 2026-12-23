export type SsrfReason =
  'invalid-url' | 'scheme' | 'credentials' | 'port' | 'private-address' | 'dns-failed';

/** De URL of verbinding is geweigerd. `reason` is voor onze logs, niet voor de gebruiker. */
export class SsrfError extends Error {
  readonly reason: SsrfReason;

  constructor(reason: SsrfReason) {
    super(`Geweigerd door de SSRF-beveiliging: ${reason}`);
    this.name = 'SsrfError';
    this.reason = reason;
  }
}

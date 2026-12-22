/** `succeeded` betekent: alle tien controles zijn uitgevoerd. Alleen die scans vergelijken we. */
export type ScanStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export type ScanErrorCode = 'timeout' | 'dns' | 'blocked' | 'not-html' | 'http-error' | 'internal';

export interface Target {
  id: string;
  /** Resultaat van normalizeUrl. Uniek. */
  url: string;
  createdAt: string;
}

export interface Scan {
  id: string;
  targetId: string;
  status: ScanStatus;
  /** Alleen ingevuld als status `failed` is. */
  errorCode: ScanErrorCode | null;
  /** De URL zoals de gebruiker ze ingaf. Deze openen we, niet de genormaliseerde. */
  requestedUrl: string;
  /** De URL na redirects. */
  finalUrl: string | null;
  httpStatus: number | null;
  axeVersion: string | null;
  createdAt: string;
  finishedAt: string | null;
}

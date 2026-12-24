import { type FilteringProxy, SsrfError, type SsrfReason } from '@wcs/security';
import type { ScanErrorCode } from '@wcs/shared';
import { errors } from 'playwright';

/** Een fout waarvan we de code al kennen. */
export class ScanFailure extends Error {
  readonly code: ScanErrorCode;

  constructor(code: ScanErrorCode, message: string) {
    super(message);
    this.name = 'ScanFailure';
    this.code = code;
  }
}

interface FailureContext {
  proxy: Pick<FilteringProxy, 'refused' | 'stoppedBy'> | undefined;
  /** De laatste URL die de pagina zelf probeerde te openen, dus niet die van een afbeelding. */
  documentUrl: string | null;
}

/** Vertaalt elke fout naar één van onze codes. Wat we niet herkennen, is `internal`. */
export function toErrorCode(error: unknown, { proxy, documentUrl }: FailureContext): ScanErrorCode {
  if (error instanceof SsrfError) return fromSsrfReason(error.reason);

  // Chromium ziet alleen een verbroken verbinding. De proxy weet of hij die zelf weigerde.
  const host = documentUrl && URL.canParse(documentUrl) ? new URL(documentUrl).host : null;
  const refusal = proxy?.refused.find((entry) => entry.host === host);
  if (refusal) return fromSsrfReason(refusal.reason);

  // Ook te veel data valt hieronder: het contract heeft geen aparte code voor de 50 MB-limiet
  if (proxy?.stoppedBy) return 'timeout';
  if (error instanceof ScanFailure) return error.code;
  if (error instanceof errors.TimeoutError) return 'timeout';

  const message = error instanceof Error ? error.message : '';
  // De server stuurde een download of een leeg antwoord (204), dus geen pagina
  if (/Download is starting|net::ERR_ABORTED/.test(message)) return 'not-html';
  // De server is onbereikbaar of zijn certificaat klopt niet
  if (message.includes('net::ERR_')) return 'http-error';
  return 'internal';
}

function fromSsrfReason(reason: SsrfReason): ScanErrorCode {
  return reason === 'dns-failed' ? 'dns' : 'blocked';
}

import type { IdentifiedFinding } from '@wcs/shared';

/** Twijfelgevallen van axe-core (`incomplete`) tellen niet als overtreding. */
export function isViolation(finding: IdentifiedFinding): boolean {
  return finding.outcome === 'violation';
}

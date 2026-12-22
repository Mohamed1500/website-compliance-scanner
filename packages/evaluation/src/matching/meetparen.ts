import { readFileSync } from 'node:fs';
import type { IdentifiedFinding } from '@wcs/shared';
import type { Paar } from '../mutatieset/index.ts';

/** Een paar uit de mutatieset, met de findings uit de browser in plaats van de HTML. */
export interface Meetpaar extends Omit<Paar, 'oudeHtml' | 'nieuweHtml'> {
  oud: IdentifiedFinding[];
  nieuw: IdentifiedFinding[];
}

/** Gemaakt met `pnpm scan:mutatieset`. Zo heeft de meting zelf geen browser nodig, ook niet in CI. */
export const MEETPAREN_BESTAND = new URL('../../data/meetparen.json', import.meta.url);

export function laadMeetparen(): Meetpaar[] {
  return JSON.parse(readFileSync(MEETPAREN_BESTAND, 'utf8'));
}

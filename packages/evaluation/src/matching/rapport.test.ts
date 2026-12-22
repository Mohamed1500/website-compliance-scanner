import { readFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '@wcs/matching';
import { expect, test } from 'vitest';
import { stelAf } from './afstellen.ts';
import { laadMeetparen } from './meetparen.ts';
import { maakRapport, RAPPORT_BESTAND } from './rapport.ts';

test('het rapport in docs klopt met de huidige code', () => {
  // Faalt dit? Draai dan `pnpm --filter @wcs/evaluation eval:matching` en bekijk het verschil
  expect(maakRapport(laadMeetparen())).toBe(readFileSync(RAPPORT_BESTAND, 'utf8'));
});

test('config.ts bevat de beste instelling van de afstelset', { timeout: 60_000 }, () => {
  const afstelset = laadMeetparen().filter((paar) => paar.deel === 'afstelset');
  expect(stelAf(afstelset).config).toEqual(DEFAULT_CONFIG);
});

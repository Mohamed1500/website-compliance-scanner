import { expect, test } from 'vitest';
import { toonPaar, toonTestset } from './demo.ts';
import { laadMeetparen } from './meetparen.ts';

const paren = laadMeetparen();

function toon(naam: string): string {
  const paar = paren.find((p) => p.naam === naam);
  if (!paar) throw new Error(`Geen paar ${naam}`);
  return toonPaar(paar);
}

test('extra div: de baseline mist acht problemen, het algoritme geen', () => {
  const tekst = toon('webwinkel--extra-div');

  expect(tekst).toMatch(/\| Juist antwoord +\| 9 +\| 0 +\| 0 +\|/);
  expect(tekst).toMatch(/\| Baseline +\| 1 +\| 8 +\| 8 +\|/);
  expect(tekst).toMatch(/\| Eigen algoritme +\| 9 +\| 0 +\| 0 +\|/);
  expect(tekst.match(/FOUT: opgelost en nieuw/g)).toHaveLength(8);
});

test('een verkeerde koppeling valt op, ook als de aantallen kloppen', () => {
  // Drie identieke knoppen in omgekeerde volgorde: ons algoritme verwisselt er twee
  const tekst = toon('button-name--andere-volgorde');

  expect(tekst).toMatch(/\| Eigen algoritme +\| 3 +\| 0 +\| 0 +\|/);
  expect(tekst.match(/FOUT: gekoppeld aan een ander probleem/g)?.length).toBeGreaterThanOrEqual(2);
});

test('een opgelost en een nieuw probleem', () => {
  const tekst = toon('contact--overtreding-vervangen');

  expect(tekst).toMatch(/\| opgelost +\| opgelost +\| opgelost +\|/);
  expect(tekst).toMatch(/\| nieuw +\| nieuw +\| nieuw +\|/);
});

test('de cijfers zijn die van het rapport', () => {
  expect(toonTestset(paren)).toMatch(/\| Eigen algoritme +\| 99,1% \| 1,7% +\| 1,6% +\|/);
});

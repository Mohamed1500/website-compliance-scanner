import {
  createMultiSignalMatcher,
  DEFAULT_CONFIG,
  type MatchConfig,
  matchBaseline,
} from '@wcs/matching';
import type { Matcher } from '@wcs/shared';
import type { Meetpaar } from './meetparen.ts';
import { berekenCijfers, meet } from './meten.ts';

export const RAPPORT_BESTAND = new URL('../../../../docs/results/matching.md', import.meta.url);

/** Zoals in #16, vóór het afstellen. Toont of het afstellen iets opleverde. */
const STARTWAARDEN: MatchConfig = {
  weights: { selector: 1, domPath: 1, tag: 1, id: 1, classes: 1, attributes: 1, text: 1 },
  threshold: 0.5,
};

const eigen = createMultiSignalMatcher(DEFAULT_CONFIG);

/** Het rapport bevat geen datum of tijd, zodat dezelfde code altijd dezelfde tekst geeft. */
export function maakRapport(paren: readonly Meetpaar[]): string {
  const testset = paren.filter((paar) => paar.deel === 'testset');
  const afstelset = paren.filter((paar) => paar.deel === 'afstelset');
  const mutaties = [...new Set(testset.map((paar) => paar.mutatie))];
  const paginas = [...new Set(testset.map((paar) => paar.pagina))];

  return `# Resultaten van de matching

Dit bestand is gemaakt met \`pnpm --filter @wcs/evaluation eval:matching\`. Pas het niet met de hand aan. De uitleg staat in [matching.md](../matching.md).

## Testset

${totaal(testset)}

## Per soort wijziging (testset)

${verdeling(
  'Wijziging',
  mutaties.map((naam) => [naam, testset.filter((paar) => paar.mutatie === naam)]),
)}

## Per pagina (testset)

${verdeling(
  'Pagina',
  paginas.map((naam) => [naam, testset.filter((paar) => paar.pagina === naam)]),
)}

## Paren waar het eigen algoritme slechter scoort (testset)

${slechtereParen(testset)}

## Afstelset, ter vergelijking

Op deze paren zijn de gewichten en de drempel gekozen. Gebruik deze cijfers dus niet als resultaat.

${totaal(afstelset)}
`;
}

function totaal(paren: readonly Meetpaar[]): string {
  const rijen: [string, Matcher][] = [
    ['Baseline', matchBaseline],
    ['Eigen algoritme, startwaarden', createMultiSignalMatcher(STARTWAARDEN)],
    ['Eigen algoritme, afgesteld', eigen],
  ];
  return tabel(
    ['Versie', 'Precision', 'Recall', 'F1', 'Vals nieuw', 'Vals opgelost', 'Juist', 'Verkeerd'],
    rijen.map(([naam, match]) => {
      const telling = meet(match, paren);
      const { precision, recall, f1, valsNieuw, valsOpgelost } = berekenCijfers(telling);
      return [
        naam,
        ...[precision, recall, f1, valsNieuw, valsOpgelost].map(procent),
        `${telling.juist} van ${telling.verwacht}`,
        String(telling.verkeerd),
      ];
    }),
  );
}

function verdeling(kop: string, groepen: [string, Meetpaar[]][]): string {
  return tabel(
    [
      kop,
      'Paren',
      'F1 baseline',
      'F1 eigen',
      'Verschil',
      'Verkeerd baseline / eigen',
      'Vals nieuw + opgelost baseline / eigen',
    ],
    groepen.map(([naam, paren]) => {
      const a = meet(matchBaseline, paren);
      const b = meet(eigen, paren);
      return [
        naam,
        String(paren.length),
        procent(berekenCijfers(a).f1),
        procent(berekenCijfers(b).f1),
        oordeel(berekenCijfers(b).f1 - berekenCijfers(a).f1),
        `${a.verkeerd} / ${b.verkeerd}`,
        `${a.valsNieuw + a.valsOpgelost} / ${b.valsNieuw + b.valsOpgelost}`,
      ];
    }),
  );
}

function slechtereParen(paren: readonly Meetpaar[]): string {
  const slechter = paren.filter((paar) => f1(eigen, paar) < f1(matchBaseline, paar));
  const gelijk = paren.filter((paar) => f1(eigen, paar) === f1(matchBaseline, paar));
  const beter = paren.length - slechter.length - gelijk.length;
  const samenvatting = `Van de ${paren.length} paren scoort het eigen algoritme op ${beter} beter, op ${gelijk.length} gelijk en op ${slechter.length} slechter dan de baseline.`;
  if (slechter.length === 0) return samenvatting;
  return `${samenvatting}\n\n${verdeling(
    'Paar',
    slechter.map((paar) => [paar.naam, [paar]]),
  )}`;
}

function f1(match: Matcher, paar: Meetpaar): number {
  return berekenCijfers(meet(match, [paar])).f1;
}

function oordeel(verschil: number): string {
  if (verschil === 0) return 'gelijk';
  return `${verschil > 0 ? 'beter' : '**slechter**'} (${(verschil * 100).toFixed(1).replace('.', ',')})`;
}

export function procent(waarde: number): string {
  return `${(waarde * 100).toFixed(1).replace('.', ',')}%`;
}

/** Gelijke kolombreedtes, zodat de tabel ook als gewone tekst en voor Biome in orde is. */
export function tabel(koppen: string[], rijen: string[][]): string {
  const breedtes = koppen.map((kop, i) =>
    Math.max(kop.length, ...rijen.map((rij) => rij[i]?.length ?? 0)),
  );
  const maakRij = (cellen: string[]) =>
    `| ${cellen.map((cel, i) => cel.padEnd(breedtes[i] ?? 0)).join(' | ')} |`;
  const streep = `| ${breedtes.map((breedte) => '-'.repeat(breedte)).join(' | ')} |`;
  return [maakRij(koppen), streep, ...rijen.map(maakRij)].join('\n');
}

import { createMultiSignalMatcher, matchBaseline } from '@wcs/matching';
import type { MatchResult } from '@wcs/shared';
import type { VerwachteKoppeling } from '../mutatieset/index.ts';
import type { Meetpaar } from './meetparen.ts';
import { berekenCijfers, meet, sleutel } from './meten.ts';
import { procent, tabel } from './rapport.ts';

const eigenAlgoritme = createMultiSignalMatcher();

/** Toont per probleem van één paar wat elke versie ervan maakt. */
export function toonPaar(paar: Meetpaar): string {
  const baseline = matchBaseline(paar.oud, paar.nieuw);
  const eigen = eigenAlgoritme(paar.oud, paar.nieuw);

  const problemen = paar.verwacht.map((koppeling) => [
    koppeling.ruleId,
    selectorVan(paar, koppeling),
    juistAntwoord(koppeling),
    oordeel(koppeling, baseline),
    oordeel(koppeling, eigen),
  ]);
  const juist: MatchResult = {
    nogAanwezig: [],
    nieuw: paar.nieuw.filter((f) => isLos(paar, 'nieuw', sleutel(f))),
    opgelost: paar.oud.filter((f) => isLos(paar, 'oud', sleutel(f))),
  };
  const gebleven = paar.oud.length - juist.opgelost.length;

  return [
    tabel(['Regel', 'Element', 'Juist antwoord', 'Baseline', 'Eigen algoritme'], problemen),
    tabel(
      ['Versie', 'Nog aanwezig', 'Nieuw', 'Opgelost'],
      [
        ['Juist antwoord', gebleven, juist.nieuw.length, juist.opgelost.length],
        ...[baseline, eigen].map((r, i) => [
          i === 0 ? 'Baseline' : 'Eigen algoritme',
          r.nogAanwezig.length,
          r.nieuw.length,
          r.opgelost.length,
        ]),
      ].map((rij) => rij.map(String)),
    ),
  ].join('\n\n');
}

/** De cijfers over de hele testset, uit dezelfde meting als docs/results/matching.md. */
export function toonTestset(paren: readonly Meetpaar[]): string {
  const testset = paren.filter((paar) => paar.deel === 'testset');
  return tabel(
    [`Testset (${testset.length} paren)`, 'F1', 'Vals nieuw', 'Vals opgelost'],
    [matchBaseline, eigenAlgoritme].map((match, i) => {
      const { f1, valsNieuw, valsOpgelost } = berekenCijfers(meet(match, testset));
      return [
        i === 0 ? 'Baseline' : 'Eigen algoritme',
        ...[f1, valsNieuw, valsOpgelost].map(procent),
      ];
    }),
  );
}

function juistAntwoord({ oud, nieuw }: VerwachteKoppeling): string {
  if (oud !== null && nieuw !== null) return 'nog aanwezig';
  return oud === null ? 'nieuw' : 'opgelost';
}

function oordeel(koppeling: VerwachteKoppeling, { nogAanwezig }: MatchResult): string {
  const oud = koppeling.oud && `${koppeling.ruleId} ${koppeling.oud}`;
  const nieuw = koppeling.nieuw && `${koppeling.ruleId} ${koppeling.nieuw}`;
  const paar = nogAanwezig.find((p) => sleutel(p.oud) === oud || sleutel(p.nieuw) === nieuw);

  if (!paar) {
    // Een gemiste koppeling geeft twee valse meldingen voor hetzelfde probleem
    if (oud && nieuw) return 'FOUT: opgelost en nieuw';
    return juistAntwoord(koppeling);
  }
  if (sleutel(paar.oud) !== oud || sleutel(paar.nieuw) !== nieuw) {
    return 'FOUT: gekoppeld aan een ander probleem';
  }
  return `nog aanwezig (score ${paar.score.toFixed(2).replace('.', ',')})`;
}

function selectorVan(paar: Meetpaar, { ruleId, oud, nieuw }: VerwachteKoppeling): string {
  const finding =
    paar.oud.find((f) => sleutel(f) === `${ruleId} ${oud}`) ??
    paar.nieuw.find((f) => sleutel(f) === `${ruleId} ${nieuw}`);
  return finding?.element?.selector ?? '';
}

/** Is dit probleem alleen in de oude of alleen in de nieuwe pagina aanwezig? */
function isLos(paar: Meetpaar, kant: 'oud' | 'nieuw', gezocht: string): boolean {
  const koppeling = paar.verwacht.find((v) => `${v.ruleId} ${v[kant]}` === gezocht);
  return koppeling !== undefined && (koppeling.oud === null || koppeling.nieuw === null);
}

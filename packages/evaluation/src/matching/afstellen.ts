import { createMultiSignalMatcher, type MatchConfig } from '@wcs/matching';
import type { MatchResult } from '@wcs/shared';
import type { Meetpaar } from './meetparen.ts';
import { beoordeel, berekenCijfers, type Telling, telOp } from './meten.ts';

type Gewichten = MatchConfig['weights'];

const KENMERKEN = ['selector', 'domPath', 'tag', 'id', 'classes', 'attributes', 'text'] as const;
const GEWICHTEN = [0, 1, 2];
/** 0,30 tot 0,90 in stappen van 0,05. */
export const DREMPELS = Array.from({ length: 13 }, (_, i) => (30 + 5 * i) / 100);

export interface Afstelling {
  config: MatchConfig;
  telling: Telling;
  /** Alle drempels die met deze gewichten even goed scoren. */
  drempels: number[];
}

/**
 * Probeert elke combinatie van gewichten en drempels en geeft de beste terug:
 * 1. de hoogste F1-score;
 * 2. dan de minste valse meldingen (vals nieuw + vals opgelost);
 * 3. dan de gewichten die het minst afwijken van 1, dus geen kenmerk uitschakelen zonder bewijs;
 * 4. dan de middelste van de drempels die even goed scoren.
 */
export function stelAf(paren: readonly Meetpaar[]): Afstelling {
  let beste: (Afstelling & { rang: number[] }) | undefined;
  for (const weights of alleGewichten()) {
    const perDrempel = meetDrempels(weights, paren);
    const afwijking = KENMERKEN.reduce((som, naam) => som + Math.abs(weights[naam] - 1), 0);

    const metRang = perDrempel.map(({ drempel, telling }) => ({
      drempel,
      telling,
      rang: [berekenCijfers(telling).f1, -(telling.valsNieuw + telling.valsOpgelost), -afwijking],
    }));
    const top = metRang.reduce((a, b) => (vergelijk(b.rang, a.rang) > 0 ? b : a));
    if (beste && vergelijk(top.rang, beste.rang) <= 0) continue;

    const drempels = metRang
      .filter(({ rang }) => vergelijk(rang, top.rang) === 0)
      .map(({ drempel }) => drempel);
    const threshold = drempels[Math.floor((drempels.length - 1) / 2)] ?? top.drempel;
    beste = { config: { weights, threshold }, telling: top.telling, drempels, rang: top.rang };
  }
  if (!beste) throw new Error('Geen combinaties om te proberen');
  const { rang, ...afstelling } = beste;
  return afstelling;
}

/** Meet alle drempels met dezelfde gewichten. */
export function meetDrempels(weights: Gewichten, paren: readonly Meetpaar[]) {
  // Het algoritme koppelt van hoge naar lage score. Een hogere drempel knipt dus enkel het einde
  // van de lijst weg, en één keer koppelen volstaat voor alle drempels.
  const match = createMultiSignalMatcher({ weights, threshold: 0 });
  const resultaten = paren.map((paar) => ({ paar, result: match(paar.oud, paar.nieuw) }));

  return DREMPELS.map((drempel) => ({
    drempel,
    telling: telOp(
      resultaten.map(({ paar, result }) => beoordeel(paar, metDrempel(result, drempel))),
    ),
  }));
}

export function metDrempel(result: MatchResult, drempel: number): MatchResult {
  const teLaag = result.nogAanwezig.filter(({ score }) => score < drempel);
  return {
    nogAanwezig: result.nogAanwezig.filter(({ score }) => score >= drempel),
    nieuw: [...result.nieuw, ...teLaag.map(({ nieuw }) => nieuw)],
    opgelost: [...result.opgelost, ...teLaag.map(({ oud }) => oud)],
  };
}

function alleGewichten(): Gewichten[] {
  let lijst: Partial<Gewichten>[] = [{}];
  for (const kenmerk of KENMERKEN) {
    lijst = lijst.flatMap((gewichten) =>
      GEWICHTEN.map((gewicht) => ({ ...gewichten, [kenmerk]: gewicht })),
    );
  }
  return (lijst as Gewichten[]).filter((gewichten) => Object.values(gewichten).some((g) => g > 0));
}

/** Vergelijkt twee lijsten getallen: het eerste verschil beslist. */
function vergelijk(a: readonly number[], b: readonly number[]): number {
  const i = a.findIndex((waarde, plaats) => waarde !== b[plaats]);
  return i < 0 ? 0 : (a[i] ?? 0) - (b[i] ?? 0);
}

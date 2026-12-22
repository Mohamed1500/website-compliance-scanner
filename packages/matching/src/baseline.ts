import type { IdentifiedFinding, MatchResult } from '@wcs/shared';

/**
 * Eenvoudige vergelijking: twee findings horen samen als de regel en de selector exact gelijk zijn.
 * Paginabrede findings hebben geen selector, dus daar telt alleen de regel.
 * Dit is het vergelijkingspunt voor ons eigen algoritme (#16). Maak de baseline dus niet slimmer.
 */
export function matchBaseline(
  oudeFindings: readonly IdentifiedFinding[],
  nieuweFindings: readonly IdentifiedFinding[],
): MatchResult {
  const result: MatchResult = { nieuw: [], opgelost: [], nogAanwezig: [] };

  const beschikbaar = new Map<string, IdentifiedFinding[]>();
  for (const oud of oudeFindings.filter(isViolation)) {
    const groep = beschikbaar.get(keyOf(oud));
    if (groep) groep.push(oud);
    else beschikbaar.set(keyOf(oud), [oud]);
  }

  for (const nieuw of nieuweFindings.filter(isViolation)) {
    // `shift` haalt de oude finding weg, zodat ze maar één keer gekoppeld wordt
    const oud = beschikbaar.get(keyOf(nieuw))?.shift();
    if (oud) result.nogAanwezig.push({ oud, nieuw, score: 1 });
    else result.nieuw.push(nieuw);
  }

  result.opgelost = [...beschikbaar.values()].flat();
  return result;
}

/** Twijfelgevallen van axe-core (`incomplete`) tellen niet als overtreding. */
function isViolation(finding: IdentifiedFinding): boolean {
  return finding.outcome === 'violation';
}

function keyOf(finding: IdentifiedFinding): string {
  return JSON.stringify([finding.ruleId, finding.element?.selector ?? null]);
}

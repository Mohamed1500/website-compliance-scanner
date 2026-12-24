import { createMultiSignalMatcher, matchBaseline } from '@wcs/matching';
import type { IdentifiedFinding, MatchResult, RuleId } from '@wcs/shared';
import type { SavedScan } from './store.ts';

const match = createMultiSignalMatcher();

export interface ScanComparison extends MatchResult {
  /** Was een fout, maar axe-core is er in de nieuwe scan niet meer zeker van. Zit niet in `opgelost`. */
  onzeker: IdentifiedFinding[];
  /** Regels die maar één van de twee scans controleerde. Die vergelijken we niet. */
  skippedRules: RuleId[];
  /** Dezelfde scans, vergeleken met de eenvoudige baseline. */
  baseline: MatchResult;
}

/** Vergelijkt twee scans van dezelfde pagina met ons eigen algoritme. */
export function compareScans(oud: SavedScan, nieuw: SavedScan): ScanComparison {
  if (oud.id === nieuw.id) throw new Error('Dit is twee keer dezelfde scan.');
  if (oud.url !== nieuw.url) {
    throw new Error(`Dit zijn scans van twee verschillende pagina's:\n${oud.url}\n${nieuw.url}`);
  }

  // Anders lijkt elk probleem van een regel die er later bijkwam nieuw
  const shared = oud.rules.filter((id) => nieuw.rules.includes(id));
  const skippedRules = [...new Set([...oud.rules, ...nieuw.rules])].filter(
    (id) => !shared.includes(id),
  );
  const oude = oud.findings.filter(({ ruleId }) => shared.includes(ruleId));
  const nieuwe = nieuw.findings.filter(({ ruleId }) => shared.includes(ruleId));

  const result = match(oude, nieuwe);

  // De matching slaat `incomplete` over. We zoeken dus apart of een "opgelost" probleem daar staat.
  const doubtful = nieuwe
    .filter(({ outcome }) => outcome === 'incomplete')
    .map((finding): IdentifiedFinding => ({ ...finding, outcome: 'violation' }));
  const { nogAanwezig: twijfel, opgelost } = match(result.opgelost, doubtful);

  return {
    ...result,
    opgelost,
    onzeker: twijfel.map((pair) => pair.oud),
    skippedRules,
    baseline: matchBaseline(oude, nieuwe),
  };
}

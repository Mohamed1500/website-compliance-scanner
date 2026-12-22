import type { IdentifiedFinding, Matcher, MatchResult } from '@wcs/shared';
import { DEFAULT_CONFIG, type MatchConfig } from './config.ts';
import { isViolation } from './is-violation.ts';
import {
  attributeSimilarity,
  type PathStep,
  type PreparedText,
  pathSimilarity,
  preparePath,
  prepareText,
  setSimilarity,
  textSimilarity,
} from './similarity.ts';

interface Candidate {
  oud: IdentifiedFinding;
  nieuw: IdentifiedFinding;
  score: number;
}

/**
 * Ons eigen algoritme. Geeft elk mogelijk paar van dezelfde regel een score en koppelt daarna
 * telkens het paar met de hoogste score. Zie docs/matching.md.
 */
export function createMultiSignalMatcher(config: MatchConfig = DEFAULT_CONFIG): Matcher {
  return (oudeFindings, nieuweFindings) => {
    const oude = oudeFindings.filter(isViolation);
    const nieuwe = nieuweFindings.filter(isViolation);

    const candidates: Candidate[] = [];
    const nieuwePerRegel = Map.groupBy(
      nieuwe.map((nieuw) => ({ nieuw, element: prepare(nieuw) })),
      ({ nieuw }) => nieuw.ruleId,
    );
    for (const oud of oude) {
      const oudElement = prepare(oud);
      for (const { nieuw, element } of nieuwePerRegel.get(oud.ruleId) ?? []) {
        const score = scorePair(oudElement, element, config);
        if (score >= config.threshold) candidates.push({ oud, nieuw, score });
      }
    }
    // Bij een gelijke score blijft de volgorde van de findings behouden
    candidates.sort((a, b) => b.score - a.score);

    const gekoppeld = new Set<IdentifiedFinding>();
    const nogAanwezig: MatchResult['nogAanwezig'] = [];
    for (const candidate of candidates) {
      if (gekoppeld.has(candidate.oud) || gekoppeld.has(candidate.nieuw)) continue;
      gekoppeld.add(candidate.oud).add(candidate.nieuw);
      nogAanwezig.push(candidate);
    }

    return {
      nieuw: nieuwe.filter((finding) => !gekoppeld.has(finding)),
      opgelost: oude.filter((finding) => !gekoppeld.has(finding)),
      nogAanwezig,
    };
  };
}

interface PreparedElement {
  selector: PreparedText;
  domPath: PathStep[];
  tag: string;
  id: string | null;
  classes: string[];
  attributes: Map<string, PreparedText>;
  text: PreparedText;
}

function prepare({ element }: IdentifiedFinding): PreparedElement | null {
  if (!element) return null;
  const { tag, id, classes, attributes, text } = element.signature;
  return {
    selector: prepareText(element.selector),
    domPath: preparePath(element.domPath),
    tag,
    id,
    classes,
    attributes: new Map(Object.entries(attributes).map(([k, value]) => [k, prepareText(value)])),
    text: prepareText(text),
  };
}

/** Gewogen gemiddelde van de gelijkenis per kenmerk, van 0 tot 1. */
function scorePair(
  a: PreparedElement | null,
  b: PreparedElement | null,
  { weights }: MatchConfig,
): number {
  // Paginabreed: er is hoogstens één finding per regel, dus de regel volstaat
  if (!a || !b) return a === b ? 1 : 0;

  let sum = 0;
  let total = 0;
  const add = (weight: number, similarity: number) => {
    sum += weight * similarity;
    total += weight;
  };

  add(weights.selector, textSimilarity(a.selector, b.selector));
  add(weights.domPath, pathSimilarity(a.domPath, b.domPath));
  add(weights.tag, a.tag === b.tag ? 1 : 0);

  // Hebben beide elementen een kenmerk niet, dan zegt dat niets en telt het niet mee
  if (a.id !== null || b.id !== null) add(weights.id, a.id === b.id ? 1 : 0);
  if (a.classes.length + b.classes.length > 0) {
    add(weights.classes, setSimilarity(a.classes, b.classes));
  }
  if (a.attributes.size + b.attributes.size > 0) {
    add(weights.attributes, attributeSimilarity(a.attributes, b.attributes));
  }
  if (a.text.text !== '' || b.text.text !== '') add(weights.text, textSimilarity(a.text, b.text));

  return total === 0 ? 0 : sum / total;
}

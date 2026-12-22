import type { ElementRuleId, PageRuleId } from './rules.ts';

export type Severity = 'minor' | 'moderate' | 'serious' | 'critical';

/** `incomplete`: axe-core kon het niet met zekerheid beoordelen. Telt niet als overtreding. */
export type Outcome = 'violation' | 'incomplete';

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Kenmerken van het element zelf, los van zijn plaats in de pagina. */
export interface ElementSignature {
  /** In kleine letters, bv. `button`. */
  tag: string;
  id: string | null;
  /** Alfabetisch gesorteerd en zonder dubbels. */
  classes: string[];
  /**
   * Alleen attributen uit SIGNATURE_ATTRIBUTES, hoogstens 200 tekens per waarde.
   * Ontbreekt een attribuut, dan ontbreekt de sleutel. URL's zonder query en fragment.
   */
  attributes: Record<string, string>;
  /** `textContent`: witruimte samengevoegd, hoogstens 200 tekens. */
  text: string;
}

export interface ElementIdentity {
  /** CSS-selector, bv. `#bestel > button`. Delen in een iframe of shadow DOM gescheiden met ` >>> `. */
  selector: string;
  /** Volledig pad vanaf `html`, bv. `html > body > main:nth-child(1) > button:nth-child(2)`. */
  domPath: string;
  signature: ElementSignature;
  /** HTML van een vreemde site: altijd als tekst tonen, nooit als HTML. */
  htmlSnippet: string;
}

interface FindingBase {
  outcome: Outcome;
  severity: Severity;
  /** Uitleg voor de gebruiker. */
  message: string;
  /** Extra gegevens per regel, bv. de gemeten contrastverhouding. Niet gebruikt door de matching. */
  details: Record<string, JsonValue>;
}

export interface ElementFinding extends FindingBase {
  ruleId: ElementRuleId;
  element: ElementIdentity;
}

/** Hoogstens één per regel per scan. */
export interface PageFinding extends FindingBase {
  ruleId: PageRuleId;
  element: null;
}

/** Wat elke check oplevert. */
export type Finding = ElementFinding | PageFinding;

/** Een finding met id: uit de database, of uit de mutatieset. */
export type IdentifiedFinding = Finding & { id: string };

export const SIGNATURE_ATTRIBUTES = [
  'action',
  'alt',
  'aria-label',
  'aria-labelledby',
  'for',
  'formaction',
  'href',
  'name',
  'placeholder',
  'role',
  'src',
  'title',
  'type',
] as const;

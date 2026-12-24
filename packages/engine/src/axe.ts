import { AxeBuilder } from '@axe-core/playwright';
import {
  type ElementSignature,
  type Finding,
  type JsonValue,
  type Outcome,
  type RULES,
  type RuleId,
  SIGNATURE_ATTRIBUTES,
} from '@wcs/shared';
import type { Frame, Page } from 'playwright';

export type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;
type AxeNode = AxeResults['violations'][number]['nodes'][number];
type AccessibilityRuleId = {
  [R in RuleId]: (typeof RULES)[R]['category'] extends 'a11y' ? R : never;
}[RuleId];
/** Onze eigen formuliercheck draait ook via axe-core, zie forms.ts. */
type AxeRuleId = AccessibilityRuleId | 'form-http-action';

export interface AccessibilityResult {
  findings: Finding[];
  /** Hoort bij de scan: een andere versie kan andere fouten vinden. */
  axeVersion: string;
}

const RULE_IDS: AccessibilityRuleId[] = [
  'color-contrast',
  'image-alt',
  'label',
  'button-name',
  'document-title',
];

const URL_ATTRIBUTES = ['action', 'formaction', 'href', 'src'];
const MAX_TEXT = 200;
/** Voorstel uit docs/analyse/04-security-en-privacy.md, nog te bevestigen door het team. */
const MAX_SNIPPET = 500;

/** Het ruwe resultaat van axe-core. Eén `.options()`: na `.withRules()` wist die de filter. */
export function runAxe(page: Page): Promise<AxeResults> {
  return new AxeBuilder({ page }).options({ runOnly: RULE_IDS, ancestry: true }).analyze();
}

/** Voert onze vijf WCAG-regels uit op een pagina die al geladen is. */
export async function checkAccessibility(page: Page): Promise<AccessibilityResult> {
  const results = await runAxe(page);
  return { findings: await toFindings(page, results), axeVersion: results.testEngine.version };
}

/** Zet het resultaat van axe-core om naar ons contract. Ook gebruikt door forms.ts. */
export async function toFindings(page: Page, results: AxeResults): Promise<Finding[]> {
  const found = [
    ...results.violations.map((rule) => ({ rule, outcome: 'violation' as Outcome })),
    ...results.incomplete.map((rule) => ({ rule, outcome: 'incomplete' as Outcome })),
  ].flatMap(({ rule, outcome }) =>
    rule.nodes.map((node) => ({
      ruleId: rule.id as AxeRuleId,
      node,
      base: {
        outcome,
        severity: node.impact ?? rule.impact ?? ('serious' as const),
        message: rule.help,
        details: detailsOf(rule.id as AxeRuleId, node),
      },
    })),
  );

  const signatures = await readSignatures(
    page,
    found.map(({ node }) => node),
  );

  return found.map(({ ruleId, node, base }, i): Finding => {
    // axe wijst hier naar `html`, maar de fout geldt voor de hele pagina
    if (ruleId === 'document-title') return { ...base, ruleId, element: null };
    return {
      ...base,
      ruleId,
      element: {
        selector: joinPath(node.target),
        domPath: joinPath(node.ancestry),
        signature: signatures[i] as ElementSignature,
        htmlSnippet: node.html.slice(0, MAX_SNIPPET),
      },
    };
  });
}

/**
 * Een pad van axe: elk deel is een iframe dieper, en een lijst binnen een deel gaat door een
 * shadow DOM. `['iframe', ['#kaart', 'button']]` is een knop in een component in een iframe.
 */
type AxePath = NonNullable<AxeNode['ancestry']>;

function joinPath(path: AxePath | undefined): string {
  return (path ?? []).flat().join(' >>> ');
}

/** Leest de kenmerken van alle elementen, met één aanroep per iframe. */
async function readSignatures(page: Page, nodes: AxeNode[]): Promise<ElementSignature[]> {
  const signatures: ElementSignature[] = [];
  const byFrame = new Map<string, { index: number; path: string[] }[]>();
  nodes.forEach((node, index) => {
    const parts = (node.ancestry ?? []).map((part) => [part].flat());
    const key = JSON.stringify(parts.slice(0, -1));
    byFrame.set(key, [...(byFrame.get(key) ?? []), { index, path: parts.at(-1) ?? [] }]);
  });

  for (const [key, elements] of byFrame) {
    const frame = await findFrame(page, JSON.parse(key) as string[][]);
    const read = await frame.evaluate(readInPage, {
      paths: elements.map(({ path }) => path),
      names: [...SIGNATURE_ATTRIBUTES],
      urls: URL_ATTRIBUTES,
      maxText: MAX_TEXT,
    });
    elements.forEach(({ index }, i) => {
      signatures[index] = read[i] as ElementSignature;
    });
  }
  return signatures;
}

async function findFrame(page: Page, framePath: string[][]): Promise<Frame> {
  let frame = page.mainFrame();
  for (const path of framePath) {
    const handle = await frame.evaluateHandle((selectors) => {
      let root: Document | ShadowRoot | null = document;
      let element: Element | null = null;
      for (const selector of selectors) {
        element = root?.querySelector(selector) ?? null;
        root = element?.shadowRoot ?? null;
      }
      return element;
    }, path);
    const next = await handle.asElement()?.contentFrame();
    if (!next) throw new Error('De pagina veranderde tijdens de scan: iframe is weg');
    frame = next;
  }
  return frame;
}

/** Draait in de browser en kan dus niets van buiten deze functie gebruiken. Zie docs/datamodel.md. */
function readInPage({
  paths,
  names,
  urls,
  maxText,
}: {
  paths: string[][];
  names: string[];
  urls: string[];
  maxText: number;
}): ElementSignature[] {
  return paths.map((path) => {
    let root: Document | ShadowRoot | null = document;
    let element: Element | null = null;
    for (const selector of path) {
      element = root?.querySelector(selector) ?? null;
      root = element?.shadowRoot ?? null;
    }
    if (!element) throw new Error('De pagina veranderde tijdens de scan: element is weg');

    const attributes: Record<string, string> = {};
    for (const name of names) {
      const value = element.getAttribute(name);
      if (value === null) continue;
      // Na `?` en `#` kunnen persoonsgegevens staan
      const kept = urls.includes(name) ? value.replace(/[?#].*$/s, '') : value;
      attributes[name] = kept.slice(0, maxText);
    }
    return {
      tag: element.localName,
      // Niet `element.id`: in een formulier met `<input name="id">` geeft dat het invoerveld
      id: element.getAttribute('id') || null,
      classes: [...new Set(element.classList)].sort(),
      attributes,
      text: (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, maxText),
    };
  });
}

function detailsOf(ruleId: AxeRuleId, node: AxeNode): Record<string, JsonValue> {
  if (ruleId === 'color-contrast') return contrastDetails(node);
  if (ruleId === 'form-http-action')
    return { target: String(node.any[0]?.data).slice(0, MAX_TEXT) };
  return {};
}

function contrastDetails(node: AxeNode): Record<string, JsonValue> {
  const data = node.any[0]?.data ?? {};
  const details: Record<string, JsonValue> = {};
  for (const key of ['contrastRatio', 'expectedContrastRatio', 'fgColor', 'bgColor']) {
    if (data[key] !== undefined && data[key] !== null) details[key] = data[key];
  }
  // Waarom axe het niet zeker weet, bv. `bgGradient`
  if (data.messageKey) details.reason = data.messageKey;
  return details;
}

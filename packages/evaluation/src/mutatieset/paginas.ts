import { readFileSync } from 'node:fs';
import { type ElementRuleId, RULES } from '@wcs/shared';
import { JSDOM } from 'jsdom';

export type Deel = 'afstelset' | 'testset';

/**
 * Vastgelegd vóór het afstellen. We splitsen per pagina en niet per paar: anders staan bijna
 * dezelfde elementen in beide delen en lijkt het resultaat beter dan het is.
 */
export const PAGINAS: Record<string, Deel> = {
  'button-name': 'afstelset',
  label: 'afstelset',
  nieuws: 'afstelset',
  'color-contrast': 'testset',
  'image-alt': 'testset',
  'forms-http': 'testset',
  webwinkel: 'testset',
  contact: 'testset',
  dashboard: 'testset',
};

export interface Fout {
  ruleId: ElementRuleId;
  element: Element;
}

export interface Pagina {
  dom: JSDOM;
  /** De elementen met een overtreding. */
  fouten: Fout[];
}

const TESTSITE = new URL('../../../../apps/testsite/', import.meta.url);
const BRONPAGINAS = new URL('../../bronpaginas/', import.meta.url);

const verwacht: Record<string, { ruleId: string; selector: string | null }[]> = JSON.parse(
  readFileSync(new URL('expected.json', TESTSITE), 'utf8'),
);

/** Laadt telkens een verse kopie, zodat een wijziging nooit in een ander paar terechtkomt. */
export function laadPagina(naam: string): Pagina {
  const uitTestsite = verwacht[`${naam}.html`];
  return uitTestsite ? laadTestsite(naam, uitTestsite) : laadBronpagina(naam);
}

function laadTestsite(naam: string, regels: { ruleId: string; selector: string | null }[]): Pagina {
  const dom = new JSDOM(readFileSync(new URL(`pages/${naam}.html`, TESTSITE), 'utf8'));
  const { document } = dom.window;

  const fouten = regels.map(({ ruleId, selector }) => {
    const element = selector === null ? null : document.querySelector(selector);
    if (!element) throw new Error(`${naam}: geen element voor ${selector}`);
    return { ruleId: toElementRule(ruleId), element };
  });

  // Met id's zoals `btn-fout-1` blijft elke selector gelijk en scoort de baseline vanzelf goed.
  // Id's waar een label naar verwijst, blijven staan: zonder die id ontstaat een nieuwe fout.
  for (const element of document.querySelectorAll('[id]')) {
    if (!isVerwezen(element)) element.removeAttribute('id');
  }
  return { dom, fouten };
}

function laadBronpagina(naam: string): Pagina {
  const dom = new JSDOM(readFileSync(new URL(`${naam}.html`, BRONPAGINAS), 'utf8'));
  const elementen = [...dom.window.document.querySelectorAll('[data-fout]')];

  const fouten = elementen.map((element) => ({
    ruleId: toElementRule(element.getAttribute('data-fout') ?? ''),
    element,
  }));
  // Het antwoord mag niet in de pagina staan die we scannen
  for (const element of elementen) element.removeAttribute('data-fout');
  return { dom, fouten };
}

function isVerwezen({ id, ownerDocument }: Element): boolean {
  return ownerDocument.querySelector(`[for="${id}"], [aria-labelledby="${id}"]`) !== null;
}

function toElementRule(ruleId: string): ElementRuleId {
  if (ruleId in RULES && RULES[ruleId as keyof typeof RULES].scope === 'element') {
    return ruleId as ElementRuleId;
  }
  throw new Error(`Geen elementregel: ${ruleId}`);
}

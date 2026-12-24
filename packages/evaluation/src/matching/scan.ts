import { checkAccessibility } from '@wcs/engine';
import {
  type ElementFinding,
  type ElementSignature,
  type IdentifiedFinding,
  SIGNATURE_ATTRIBUTES,
} from '@wcs/shared';
import type { Page } from 'playwright';

const URL_ATTRIBUTEN = ['action', 'formaction', 'href', 'src'];

/**
 * Scan voor de mutatieset. De WCAG-regels komen van onze eigen scanner, de formulieren van een
 * eenvoudige check tot #9 klaar is. Paginabrede problemen meten we niet. De pagina staat al open.
 */
export async function scanVoorMeting(page: Page, prefix: string): Promise<IdentifiedFinding[]> {
  const { findings } = await checkAccessibility(page);
  const gevonden = findings.flatMap((finding): ElementFinding[] => {
    if (finding.element === null || finding.outcome !== 'violation') return [];
    const { ruleId, outcome, severity, message, element } = finding;
    // De matching gebruikt `details` en `htmlSnippet` niet. Leeg houdt het gegevensbestand klein.
    return [
      { ruleId, outcome, severity, message, details: {}, element: { ...element, htmlSnippet: '' } },
    ];
  });

  return [...gevonden, ...(await zoekHttpFormulieren(page))].map((finding, i) => ({
    ...finding,
    id: `${prefix}${i + 1}`,
  }));
}

async function zoekHttpFormulieren(page: Page): Promise<ElementFinding[]> {
  const elementen = await page.evaluate(leesHttpFormulieren, {
    namen: [...SIGNATURE_ATTRIBUTES],
    urls: URL_ATTRIBUTEN,
  });
  return elementen.map((element) => ({
    ruleId: 'form-http-action',
    outcome: 'violation',
    severity: 'serious',
    message: 'Formulier verstuurt via http',
    details: {},
    element: { ...element, htmlSnippet: '' },
  }));
}

/**
 * Draait in de browser. Gebruikt de selectors van axe-core, zodat alle regels dezelfde soort
 * selector hebben. Zie docs/datamodel.md voor de afspraken over de kenmerken.
 */
function leesHttpFormulieren({ namen, urls }: { namen: string[]; urls: string[] }) {
  // axe-core staat nog in de pagina na de scan hierboven
  const { axe } = window as unknown as {
    axe: {
      setup(): void;
      teardown(): void;
      utils: Record<'getSelector' | 'getAncestry', (element: Element) => string>;
    };
  };
  const fout = [...document.querySelectorAll('form[action], [formaction]')].filter((element) =>
    /^http:/i.test(element.getAttribute('formaction') ?? element.getAttribute('action') ?? ''),
  );
  axe.setup();
  const gevonden = fout.map((element) => {
    const signature: ElementSignature = {
      tag: element.localName,
      id: element.getAttribute('id') || null,
      classes: [...new Set(element.classList)].sort(),
      attributes: Object.fromEntries(
        namen.flatMap((naam) => {
          const waarde = element.getAttribute(naam);
          if (waarde === null) return [];
          const zonderQuery = urls.includes(naam) ? waarde.replace(/[?#].*$/s, '') : waarde;
          return [[naam, zonderQuery.slice(0, 200)]];
        }),
      ),
      text: (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
    };
    return {
      selector: axe.utils.getSelector(element),
      domPath: axe.utils.getAncestry(element),
      signature,
    };
  });
  axe.teardown();
  return gevonden;
}

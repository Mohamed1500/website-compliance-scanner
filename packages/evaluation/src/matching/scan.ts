import { AxeBuilder } from '@axe-core/playwright';
import {
  type ElementFinding,
  type ElementRuleId,
  type IdentifiedFinding,
  type Severity,
  SIGNATURE_ATTRIBUTES,
} from '@wcs/shared';
import type { Page } from 'playwright';

const AXE_REGELS = ['color-contrast', 'image-alt', 'label', 'button-name'];

const URL_ATTRIBUTEN = ['action', 'formaction', 'href', 'src'];

/**
 * Eenvoudige scan voor de mutatieset, tot de echte scanner klaar is (#7 en #9). Zoekt alleen de
 * regels die bij een element horen. De pagina staat al open.
 */
export async function scanVoorMeting(page: Page, prefix: string): Promise<IdentifiedFinding[]> {
  const { violations } = await new AxeBuilder({ page })
    .options({ runOnly: AXE_REGELS, ancestry: true })
    .analyze();

  const findings: ElementFinding[] = [];
  for (const { id, impact, help, nodes } of violations) {
    for (const node of nodes) {
      const domPath = String(node.ancestry?.[0]);
      const finding = maakFinding(id as ElementRuleId, impact ?? 'serious', help);
      findings.push(await finding(page, domPath, String(node.target[0])));
    }
  }

  for (const { domPath, selector } of await zoekHttpFormulieren(page)) {
    const finding = maakFinding('form-http-action', 'serious', 'Formulier verstuurt via http');
    findings.push(await finding(page, domPath, selector));
  }
  return findings.map((finding, i) => ({ ...finding, id: `${prefix}${i + 1}` }));
}

function maakFinding(ruleId: ElementRuleId, severity: Severity, message: string) {
  return async (page: Page, domPath: string, selector: string): Promise<ElementFinding> => ({
    ruleId,
    outcome: 'violation',
    severity,
    message,
    details: {},
    // De matching gebruikt het HTML-fragment niet. Leeg houdt het gegevensbestand klein.
    element: { selector, domPath, signature: await leesKenmerken(page, domPath), htmlSnippet: '' },
  });
}

/** Zie docs/datamodel.md voor de afspraken over de kenmerken. */
function leesKenmerken(page: Page, domPath: string) {
  return page.locator(domPath).evaluate(
    (element, { namen, urls }) => ({
      tag: element.localName,
      id: element.id || null,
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
    }),
    { namen: [...SIGNATURE_ATTRIBUTES], urls: URL_ATTRIBUTEN },
  );
}

/** Gebruikt de selectors van axe-core, zodat alle regels dezelfde soort selector hebben. */
function zoekHttpFormulieren(page: Page): Promise<{ domPath: string; selector: string }[]> {
  return page.evaluate(() => {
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
    const gevonden = fout.map((element) => ({
      domPath: axe.utils.getAncestry(element),
      selector: axe.utils.getSelector(element),
    }));
    axe.teardown();
    return gevonden;
  });
}

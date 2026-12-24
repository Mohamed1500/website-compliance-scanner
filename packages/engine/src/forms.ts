import { AxeBuilder } from '@axe-core/playwright';
import type { Finding } from '@wcs/shared';
import axe from 'axe-core';
import type { Page } from 'playwright';
import { toFindings } from './axe.ts';

const RULE_ID = 'form-http-action';

/**
 * Zoekt formulieren en verzendknoppen die gegevens via http versturen. De controle is van ons.
 * axe-core voert ze enkel uit: zo krijgen we dezelfde selectors als bij de WCAG-regels, en tellen
 * iframes en shadow DOM ook mee.
 */
export async function checkForms(page: Page): Promise<Finding[]> {
  const results = await new AxeBuilder({ page, axeSource: axe.source + CONFIGURE })
    .options({ runOnly: [RULE_ID], ancestry: true })
    .analyze();
  return toFindings(page, results);
}

const CONFIGURE = `;axe.configure({
  checks: [{ id: 'form-target', evaluate: ${isSafe}, metadata: { impact: 'serious' } }],
  rules: [{
    id: '${RULE_ID}',
    selector: 'form, [formaction]',
    // Een verborgen formulier, zoals een loginvenster, kan later nog verschijnen
    excludeHidden: false,
    any: ['form-target'],
    metadata: { help: 'Formulier verstuurt via http' },
  }],
});`;

/**
 * Draait in de browser en kan dus niets van buiten deze functie gebruiken.
 * Leest attributen en niet `form.action`: met `<input name="action">` geeft dat het invoerveld.
 */
function isSafe(this: { data(value: string): void }, element: Element): boolean {
  const isForm = element.localName === 'form';
  const button = element as HTMLButtonElement | HTMLInputElement;
  // `formaction` werkt alleen op een verzendknop die bij een formulier hoort
  if (!isForm && !(['submit', 'image'].includes(button.type) && button.form)) return true;

  const form = isForm ? element : (button.form as Element);
  const method = (!isForm && element.getAttribute('formmethod')) || form.getAttribute('method');
  // Zo'n formulier sluit alleen een venster en verstuurt niets
  if (method?.toLowerCase() === 'dialog') return true;

  const value = element.getAttribute(isForm ? 'action' : 'formaction')?.trim();
  // Zonder adres verstuurt een formulier naar de pagina zelf
  const target = value ? URL.parse(value, document.baseURI) : URL.parse(document.URL);
  if (target?.protocol !== 'http:') return true;

  // Zonder query en fragment: daar kunnen persoonsgegevens in staan
  this.data(target.origin + target.pathname);
  return false;
}

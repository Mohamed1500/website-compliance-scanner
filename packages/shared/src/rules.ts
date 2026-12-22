/** Eén bron voor onze tien regels. `scope: 'page'` betekent: geldt voor de hele pagina, zonder element. */
export const RULES = {
  'color-contrast': { category: 'a11y', scope: 'element', wcag: '1.4.3' },
  'image-alt': { category: 'a11y', scope: 'element', wcag: '1.1.1' },
  label: { category: 'a11y', scope: 'element', wcag: '4.1.2' },
  'button-name': { category: 'a11y', scope: 'element', wcag: '4.1.2' },
  'document-title': { category: 'a11y', scope: 'page', wcag: '2.4.2' },
  csp: { category: 'security', scope: 'page', wcag: null },
  hsts: { category: 'security', scope: 'page', wcag: null },
  clickjacking: { category: 'security', scope: 'page', wcag: null },
  nosniff: { category: 'security', scope: 'page', wcag: null },
  'form-http-action': { category: 'security', scope: 'element', wcag: null },
} as const;

export type RuleId = keyof typeof RULES;
export type Category = (typeof RULES)[RuleId]['category'];

type RuleIdWithScope<S extends 'page' | 'element'> = {
  [R in RuleId]: (typeof RULES)[R]['scope'] extends S ? R : never;
}[RuleId];

export type PageRuleId = RuleIdWithScope<'page'>;
export type ElementRuleId = RuleIdWithScope<'element'>;

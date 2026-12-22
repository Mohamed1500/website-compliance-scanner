import { expect, test } from 'vitest';
import { type Finding, RULES } from './index.ts';

const pageFinding: Finding = {
  ruleId: 'csp',
  outcome: 'violation',
  severity: 'serious',
  message: 'Content-Security-Policy ontbreekt',
  details: { problems: ['missing'] },
  element: null,
};

const elementFinding: Finding = {
  ruleId: 'button-name',
  outcome: 'violation',
  severity: 'critical',
  message: 'Knop heeft geen toegankelijke naam',
  details: {},
  element: {
    selector: '#bestel > button',
    domPath: 'html > body > form > button',
    signature: {
      tag: 'button',
      id: null,
      classes: ['icon'],
      attributes: { type: 'submit' },
      text: '',
    },
    htmlSnippet: '<button class="icon" type="submit"></button>',
  },
};

// @ts-expect-error Een paginabrede regel mag geen element hebben
const _pageWithElement: Finding = { ...pageFinding, element: elementFinding.element };

// @ts-expect-error Een elementregel moet een element hebben
const _elementWithoutElement: Finding = { ...elementFinding, element: null };

test('er zijn vijf a11y-regels en vijf securityregels', () => {
  const categories = Object.values(RULES).map((rule) => rule.category);
  expect(categories.filter((c) => c === 'a11y')).toHaveLength(5);
  expect(categories.filter((c) => c === 'security')).toHaveLength(5);
});

test('een finding blijft gelijk na opslag als JSON', () => {
  for (const finding of [pageFinding, elementFinding]) {
    expect(JSON.parse(JSON.stringify(finding))).toEqual(finding);
  }
});

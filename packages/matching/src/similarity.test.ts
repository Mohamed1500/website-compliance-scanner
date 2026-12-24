import { expect, test } from 'vitest';
import * as similarity from './similarity.ts';

const { prepareText, preparePath, setSimilarity } = similarity;

const textSimilarity = (a: string, b: string) =>
  similarity.textSimilarity(prepareText(a), prepareText(b));

const pathSimilarity = (a: string, b: string) =>
  similarity.pathSimilarity(preparePath(a), preparePath(b));

const prepareAttributes = (attributes: Record<string, string>) =>
  new Map(Object.entries(attributes).map(([name, value]) => [name, prepareText(value)]));

const attributeSimilarity = (a: Record<string, string>, b: Record<string, string>) =>
  similarity.attributeSimilarity(prepareAttributes(a), prepareAttributes(b));

test('textSimilarity', () => {
  expect(textSimilarity('Verzenden', 'Verzenden')).toBe(1);
  expect(textSimilarity('Verzend', 'Verzenden')).toBeCloseTo(0.86, 2);
  expect(textSimilarity('Verzenden', 'Knop')).toBe(0);
  expect(textSimilarity('', 'Knop')).toBe(0);
  // Een letterpaar telt maar zo vaak als het in beide teksten voorkomt
  expect(textSimilarity('aaaa', 'aa')).toBe(0.5);
});

test('setSimilarity', () => {
  expect(setSimilarity(['btn', 'groot'], ['btn', 'groot'])).toBe(1);
  expect(setSimilarity(['btn', 'groot'], ['btn', 'klein'])).toBe(0.5);
  expect(setSimilarity(['btn'], [])).toBe(0);
});

test('attributeSimilarity', () => {
  expect(attributeSimilarity({ type: 'text' }, { type: 'text' })).toBe(1);
  expect(attributeSimilarity({ type: 'text' }, { type: 'text', name: 'stad' })).toBe(0.5);
  // Een leeg attribuut is iets anders dan een ontbrekend attribuut
  expect(attributeSimilarity({ alt: '' }, { alt: '' })).toBe(1);
  expect(attributeSimilarity({ alt: '' }, {})).toBe(0);
});

test('pathSimilarity', () => {
  const path = 'html > body > main:nth-child(1) > button:nth-child(2)';
  expect(pathSimilarity(path, path)).toBe(1);
  // Extra div: 4 gelijke stappen op 4 en 5
  expect(
    pathSimilarity(
      path,
      'html > body > main:nth-child(1) > div:nth-child(1) > button:nth-child(2)',
    ),
  ).toBeCloseTo(8 / 9);
  // Andere plaats: de laatste stap telt voor de helft
  expect(pathSimilarity(path, 'html > body > main:nth-child(1) > button:nth-child(5)')).toBe(
    3.5 / 4,
  );
  expect(pathSimilarity('html > body > p', 'table > tr')).toBe(0);
  // Een iframe op een andere plaats kost een halve stap, net als elk ander element
  expect(
    pathSimilarity(
      'html > body > iframe:nth-child(1) >>> html > body > button',
      'html > body > iframe:nth-child(2) >>> html > body > button',
    ),
  ).toBe(5.5 / 6);
});

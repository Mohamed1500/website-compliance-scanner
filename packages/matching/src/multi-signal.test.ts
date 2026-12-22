import type { IdentifiedFinding } from '@wcs/shared';
import { expect, test } from 'vitest';
import { createMultiSignalMatcher, DEFAULT_CONFIG } from './index.ts';
import { matchIds, onElement, onPage } from './test-findings.ts';

const match = createMultiSignalMatcher();

const verzend = {
  selector: 'main > button:nth-child(2)',
  domPath: 'html > body > main:nth-child(1) > button:nth-child(2)',
  signature: { classes: ['btn', 'icoon'], attributes: { type: 'submit' }, text: 'Verzenden' },
};

test('ongewijzigde pagina: alles nog aanwezig met score 1', () => {
  const oud = [onElement('o1', 'color-contrast', verzend), onPage('o2', 'csp')];
  const nieuw = [onElement('n1', 'color-contrast', verzend), onPage('n2', 'csp')];

  const result = match(oud, nieuw);
  expect(result.nieuw).toEqual([]);
  expect(result.opgelost).toEqual([]);
  expect(result.nogAanwezig.map((p) => p.score)).toEqual([1, 1]);
});

test.each([
  [
    'extra div rond het element',
    {
      ...verzend,
      selector: 'div > button',
      domPath: 'html > body > main:nth-child(1) > div:nth-child(2) > button',
    },
  ],
  [
    'element op een andere plaats',
    {
      ...verzend,
      selector: 'main > button:nth-child(6)',
      domPath: 'html > body > main:nth-child(1) > button:nth-child(6)',
    },
  ],
  ['andere classes', { ...verzend, signature: { ...verzend.signature, classes: ['knop'] } }],
  ['nieuwe id', { ...verzend, selector: '#x', signature: { ...verzend.signature, id: 'x' } }],
  ['andere tekst', { ...verzend, signature: { ...verzend.signature, text: 'OK' } }],
])('%s: nog aanwezig', (_naam, gewijzigd) => {
  const oud = [onElement('o1', 'color-contrast', verzend)];
  const nieuw = [onElement('n1', 'color-contrast', gewijzigd)];

  expect(matchIds(match, oud, nieuw)).toEqual({ nieuw: [], opgelost: [], nogAanwezig: ['o1-n1'] });
  expect(match(oud, nieuw).nogAanwezig[0]?.score).toBeLessThan(1);
});

test('een vervangen element is opgelost en nieuw', () => {
  const oud = [onElement('o1', 'color-contrast', verzend)];
  const nieuw = [
    onElement('n1', 'color-contrast', {
      selector: 'footer > a',
      domPath: 'html > body > footer:nth-child(3) > a',
      signature: { tag: 'a', attributes: { href: '/privacy' }, text: 'Privacy' },
    }),
  ];

  expect(matchIds(match, oud, nieuw)).toEqual({
    nieuw: ['n1'],
    opgelost: ['o1'],
    nogAanwezig: [],
  });
});

test('inhoud wint van plaats als twee elementen van plaats wisselen', () => {
  const plaats = (n: number) => ({
    selector: `p:nth-child(${n})`,
    domPath: `html > body > main:nth-child(1) > p:nth-child(${n})`,
  });
  const prijs = { tag: 'p', classes: ['prijs'], text: 'Nu maar 20 euro' };
  const datum = { tag: 'p', classes: ['datum'], text: 'Geplaatst op maandag' };
  const oud = [
    onElement('prijs', 'color-contrast', { ...plaats(1), signature: prijs }),
    onElement('datum', 'color-contrast', { ...plaats(2), signature: datum }),
  ];
  const nieuw = [
    onElement('datum', 'color-contrast', { ...plaats(1), signature: datum }),
    onElement('prijs', 'color-contrast', { ...plaats(2), signature: prijs }),
  ];

  expect(matchIds(match, oud, nieuw).nogAanwezig.sort()).toEqual(['datum-datum', 'prijs-prijs']);
});

test('identieke elementen koppelen 1-op-1, de rest is nieuw', () => {
  const op = (id: string, n: number) =>
    onElement(id, 'button-name', {
      selector: `button:nth-child(${n})`,
      domPath: `html > body > button:nth-child(${n})`,
    });

  expect(
    matchIds(match, [op('o1', 1), op('o2', 2)], [op('n1', 1), op('n2', 2), op('n3', 3)]),
  ).toEqual({ nieuw: ['n3'], opgelost: [], nogAanwezig: ['o1-n1', 'o2-n2'] });
});

test('een andere regel op hetzelfde element is geen koppeling', () => {
  const oud = [onElement('o1', 'button-name', verzend), onPage('o2', 'csp')];
  const nieuw = [onElement('n1', 'color-contrast', verzend), onPage('n2', 'hsts')];

  expect(matchIds(match, oud, nieuw)).toEqual({
    nieuw: ['n1', 'n2'],
    opgelost: ['o1', 'o2'],
    nogAanwezig: [],
  });
});

test('incomplete findings tellen niet mee', () => {
  const twijfel: IdentifiedFinding = {
    ...onElement('x', 'color-contrast', verzend),
    outcome: 'incomplete',
  };

  expect(matchIds(match, [twijfel], [twijfel])).toEqual({
    nieuw: [],
    opgelost: [],
    nogAanwezig: [],
  });
});

test('gewichten en drempel komen uit de configuratie', () => {
  const oud = [onElement('o1', 'color-contrast', verzend)];
  const nieuw = [
    onElement('n1', 'color-contrast', {
      ...verzend,
      signature: { ...verzend.signature, text: 'OK' },
    }),
  ];
  const streng = createMultiSignalMatcher({ ...DEFAULT_CONFIG, threshold: 0.95 });
  const zonderTekst = createMultiSignalMatcher({
    weights: { ...DEFAULT_CONFIG.weights, text: 0 },
    threshold: 0.95,
  });

  expect(matchIds(streng, oud, nieuw).nogAanwezig).toEqual([]);
  expect(matchIds(zonderTekst, oud, nieuw).nogAanwezig).toEqual(['o1-n1']);
});

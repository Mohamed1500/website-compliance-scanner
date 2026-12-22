import type { ElementRuleId, IdentifiedFinding, Matcher, PageRuleId } from '@wcs/shared';
import { expect, test } from 'vitest';
import { matchBaseline } from './index.ts';

const match: Matcher = matchBaseline;

const base = { outcome: 'violation', severity: 'serious', message: '', details: {} } as const;

function onElement(id: string, ruleId: ElementRuleId, selector: string): IdentifiedFinding {
  const signature = { tag: 'button', id: null, classes: [], attributes: {}, text: '' };
  return {
    ...base,
    id,
    ruleId,
    element: { selector, domPath: 'html > body > button', signature, htmlSnippet: '<button>' },
  };
}

function onPage(id: string, ruleId: PageRuleId): IdentifiedFinding {
  return { ...base, id, ruleId, element: null };
}

/** Alleen de id's, zodat een test in één oogopslag leesbaar is. */
function ids(oud: IdentifiedFinding[], nieuw: IdentifiedFinding[]) {
  const result = match(oud, nieuw);
  return {
    nieuw: result.nieuw.map((f) => f.id),
    opgelost: result.opgelost.map((f) => f.id),
    nogAanwezig: result.nogAanwezig.map((p) => `${p.oud.id}-${p.nieuw.id}`),
  };
}

test('zelfde regel en selector is nog aanwezig, met score 1', () => {
  const oud = onElement('o1', 'button-name', '#a');
  const nieuw = onElement('n1', 'button-name', '#a');

  expect(match([oud], [nieuw])).toEqual({
    nieuw: [],
    opgelost: [],
    nogAanwezig: [{ oud, nieuw, score: 1 }],
  });
});

test('nieuw, opgelost en nog aanwezig samen', () => {
  const oud = [onElement('o1', 'label', '#a'), onElement('o2', 'label', '#b')];
  const nieuw = [onElement('n1', 'label', '#c'), onElement('n2', 'label', '#b')];

  expect(ids(oud, nieuw)).toEqual({ nieuw: ['n1'], opgelost: ['o1'], nogAanwezig: ['o2-n2'] });
});

test('zelfde selector maar een andere regel is geen koppeling', () => {
  const oud = [onElement('o1', 'button-name', '#a')];
  const nieuw = [onElement('n1', 'color-contrast', '#a')];

  expect(ids(oud, nieuw)).toEqual({ nieuw: ['n1'], opgelost: ['o1'], nogAanwezig: [] });
});

test('paginabrede findings koppelen op regel', () => {
  const oud = [onPage('o1', 'csp'), onPage('o2', 'hsts')];
  const nieuw = [onPage('n1', 'csp'), onPage('n2', 'nosniff')];

  expect(ids(oud, nieuw)).toEqual({ nieuw: ['n2'], opgelost: ['o2'], nogAanwezig: ['o1-n1'] });
});

test('elke finding wordt hoogstens één keer gekoppeld', () => {
  const oud = [onElement('o1', 'label', 'input')];
  const nieuw = [onElement('n1', 'label', 'input'), onElement('n2', 'label', 'input')];

  expect(ids(oud, nieuw)).toEqual({ nieuw: ['n2'], opgelost: [], nogAanwezig: ['o1-n1'] });
  expect(ids(nieuw, oud)).toEqual({ nieuw: [], opgelost: ['n2'], nogAanwezig: ['n1-o1'] });
});

test('incomplete findings tellen niet mee', () => {
  const oud: IdentifiedFinding = { ...onElement('o1', 'label', '#a'), outcome: 'incomplete' };
  const nieuw: IdentifiedFinding = { ...onElement('n1', 'label', '#b'), outcome: 'incomplete' };

  expect(ids([oud], [nieuw])).toEqual({ nieuw: [], opgelost: [], nogAanwezig: [] });
});

test('lege scans', () => {
  const finding = onElement('x', 'label', '#a');

  expect(ids([], [])).toEqual({ nieuw: [], opgelost: [], nogAanwezig: [] });
  expect(ids([], [finding])).toEqual({ nieuw: ['x'], opgelost: [], nogAanwezig: [] });
  expect(ids([finding], [])).toEqual({ nieuw: [], opgelost: ['x'], nogAanwezig: [] });
});

// Bekende zwakte van de baseline. Ons eigen algoritme (#16) moet dit wel herkennen.
test('een gewijzigde selector geeft een vals opgelost en een vals nieuw probleem', () => {
  const oud = [onElement('o1', 'button-name', 'main > button')];
  const nieuw = [onElement('n1', 'button-name', 'div > button')];

  expect(ids(oud, nieuw)).toEqual({ nieuw: ['n1'], opgelost: ['o1'], nogAanwezig: [] });
});

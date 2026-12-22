import type { IdentifiedFinding } from '@wcs/shared';
import { expect, test } from 'vitest';
import { matchBaseline } from './index.ts';
import { matchIds, onElement, onPage } from './test-findings.ts';

test('zelfde regel en selector is nog aanwezig, met score 1', () => {
  const oud = onElement('o1', 'button-name', { selector: '#a' });
  const nieuw = onElement('n1', 'button-name', { selector: '#a' });

  expect(matchBaseline([oud], [nieuw])).toEqual({
    nieuw: [],
    opgelost: [],
    nogAanwezig: [{ oud, nieuw, score: 1 }],
  });
});

test('nieuw, opgelost en nog aanwezig samen', () => {
  const oud = [
    onElement('o1', 'label', { selector: '#a' }),
    onElement('o2', 'label', { selector: '#b' }),
  ];
  const nieuw = [
    onElement('n1', 'label', { selector: '#c' }),
    onElement('n2', 'label', { selector: '#b' }),
  ];

  expect(matchIds(matchBaseline, oud, nieuw)).toEqual({
    nieuw: ['n1'],
    opgelost: ['o1'],
    nogAanwezig: ['o2-n2'],
  });
});

test('zelfde selector maar een andere regel is geen koppeling', () => {
  const oud = [onElement('o1', 'button-name', { selector: '#a' })];
  const nieuw = [onElement('n1', 'color-contrast', { selector: '#a' })];

  expect(matchIds(matchBaseline, oud, nieuw)).toEqual({
    nieuw: ['n1'],
    opgelost: ['o1'],
    nogAanwezig: [],
  });
});

test('paginabrede findings koppelen op regel', () => {
  const oud = [onPage('o1', 'csp'), onPage('o2', 'hsts')];
  const nieuw = [onPage('n1', 'csp'), onPage('n2', 'nosniff')];

  expect(matchIds(matchBaseline, oud, nieuw)).toEqual({
    nieuw: ['n2'],
    opgelost: ['o2'],
    nogAanwezig: ['o1-n1'],
  });
});

test('elke finding wordt hoogstens één keer gekoppeld', () => {
  const oud = [onElement('o1', 'label', { selector: 'input' })];
  const nieuw = [
    onElement('n1', 'label', { selector: 'input' }),
    onElement('n2', 'label', { selector: 'input' }),
  ];

  expect(matchIds(matchBaseline, oud, nieuw)).toEqual({
    nieuw: ['n2'],
    opgelost: [],
    nogAanwezig: ['o1-n1'],
  });
  expect(matchIds(matchBaseline, nieuw, oud)).toEqual({
    nieuw: [],
    opgelost: ['n2'],
    nogAanwezig: ['n1-o1'],
  });
});

test('incomplete findings tellen niet mee', () => {
  const oud: IdentifiedFinding = {
    ...onElement('o1', 'label', { selector: '#a' }),
    outcome: 'incomplete',
  };
  const nieuw: IdentifiedFinding = {
    ...onElement('n1', 'label', { selector: '#b' }),
    outcome: 'incomplete',
  };

  expect(matchIds(matchBaseline, [oud], [nieuw])).toEqual({
    nieuw: [],
    opgelost: [],
    nogAanwezig: [],
  });
});

test('lege scans', () => {
  const finding = onElement('x', 'label', { selector: '#a' });

  expect(matchIds(matchBaseline, [], [])).toEqual({ nieuw: [], opgelost: [], nogAanwezig: [] });
  expect(matchIds(matchBaseline, [], [finding])).toEqual({
    nieuw: ['x'],
    opgelost: [],
    nogAanwezig: [],
  });
  expect(matchIds(matchBaseline, [finding], [])).toEqual({
    nieuw: [],
    opgelost: ['x'],
    nogAanwezig: [],
  });
});

// Bekende zwakte van de baseline. Ons eigen algoritme (#16) moet dit wel herkennen.
test('een gewijzigde selector geeft een vals opgelost en een vals nieuw probleem', () => {
  const oud = [onElement('o1', 'button-name', { selector: 'main > button' })];
  const nieuw = [onElement('n1', 'button-name', { selector: 'div > button' })];

  expect(matchIds(matchBaseline, oud, nieuw)).toEqual({
    nieuw: ['n1'],
    opgelost: ['o1'],
    nogAanwezig: [],
  });
});

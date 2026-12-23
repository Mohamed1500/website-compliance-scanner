import { matchBaseline } from '@wcs/matching';
import type { IdentifiedFinding, MatchResult } from '@wcs/shared';
import { expect, test } from 'vitest';
import { maakMutatieset } from '../mutatieset/index.ts';
import { metDrempel } from './afstellen.ts';
import { laadMeetparen, type Meetpaar } from './meetparen.ts';
import { beoordeel, berekenCijfers, meet } from './meten.ts';

function finding(id: string, domPath: string): IdentifiedFinding {
  return {
    id,
    ruleId: 'button-name',
    outcome: 'violation',
    severity: 'serious',
    message: '',
    details: {},
    element: {
      selector: domPath,
      domPath,
      htmlSnippet: '',
      signature: { tag: 'button', id: null, classes: [], attributes: {}, text: '' },
    },
  };
}

// a en b blijven en verhuizen, c verdwijnt, d komt erbij
const [a, b, c] = [finding('a', 'a'), finding('b', 'b'), finding('c', 'c')];
const [a2, b2, d] = [finding('a2', 'a2'), finding('b2', 'b2'), finding('d', 'd')];
const ruleId = 'button-name';
const paar: Meetpaar = {
  naam: 'test',
  pagina: 'test',
  mutatie: 'extra-div',
  deel: 'afstelset',
  verwacht: [
    { ruleId, oud: 'a', nieuw: 'a2' },
    { ruleId, oud: 'b', nieuw: 'b2' },
    { ruleId, oud: 'c', nieuw: null },
    { ruleId, oud: null, nieuw: 'd' },
  ],
  oud: [a, b, c],
  nieuw: [a2, b2, d],
};

test('alles juist', () => {
  const telling = beoordeel(paar, {
    nogAanwezig: [
      { oud: a, nieuw: a2, score: 1 },
      { oud: b, nieuw: b2, score: 1 },
    ],
    opgelost: [c],
    nieuw: [d],
  });

  expect(telling).toMatchObject({ verwacht: 2, juist: 2, verkeerd: 0 });
  expect(berekenCijfers(telling)).toEqual({
    precision: 1,
    recall: 1,
    f1: 1,
    valsNieuw: 0,
    valsOpgelost: 0,
  });
});

test('gemiste en verkeerde koppelingen tellen apart', () => {
  // a is niet gekoppeld, c en d zijn verschillende problemen maar toch gekoppeld
  const telling = beoordeel(paar, {
    nogAanwezig: [
      { oud: b, nieuw: b2, score: 1 },
      { oud: c, nieuw: d, score: 0.8 },
    ],
    opgelost: [a],
    nieuw: [a2],
  });

  expect(telling).toEqual({
    verwacht: 2,
    juist: 1,
    verkeerd: 1,
    valsNieuw: 1,
    valsOpgelost: 1,
    oud: 3,
    nieuw: 3,
  });
  expect(berekenCijfers(telling)).toMatchObject({ precision: 0.5, recall: 0.5, f1: 0.5 });
});

test('zonder koppelingen zijn alle cijfers een getal', () => {
  const telling = meet(() => ({ nieuw: [], opgelost: [], nogAanwezig: [] }), []);
  expect(Object.values(berekenCijfers(telling))).toEqual([0, 0, 0, 0, 0]);
});

test('een koppeling onder de drempel wordt nieuw en opgelost', () => {
  const result: MatchResult = {
    nogAanwezig: [
      { oud: a, nieuw: a2, score: 0.7 },
      { oud: b, nieuw: b2, score: 0.4 },
    ],
    nieuw: [],
    opgelost: [],
  };
  expect(metDrempel(result, 0.7)).toEqual({
    nogAanwezig: [{ oud: a, nieuw: a2, score: 0.7 }],
    nieuw: [b2],
    opgelost: [b],
  });
});

test('de bewaarde findings horen bij de huidige mutatieset', () => {
  // Faalt dit? Draai dan `pnpm --filter @wcs/evaluation scan:mutatieset` opnieuw
  const huidig = maakMutatieset().map(({ oudeHtml, nieuweHtml, ...rest }) => rest);
  expect(laadMeetparen().map(({ oud, nieuw, ...rest }) => rest)).toEqual(huidig);
});

test('de baseline op een ongewijzigde pagina maakt geen fouten', () => {
  const gelijk = laadMeetparen().map((p) => ({
    ...p,
    nieuw: p.oud,
    verwacht: p.verwacht.filter((v) => v.oud !== null).map((v) => ({ ...v, nieuw: v.oud })),
  }));
  expect(berekenCijfers(meet(matchBaseline, gelijk)).f1).toBe(1);
});

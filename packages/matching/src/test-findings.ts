import type {
  ElementIdentity,
  ElementRuleId,
  ElementSignature,
  IdentifiedFinding,
  Matcher,
  PageRuleId,
} from '@wcs/shared';

// Hulpfuncties voor de tests van de baseline en het algoritme.

const base = { outcome: 'violation', severity: 'serious', message: '', details: {} } as const;

export function onElement(
  id: string,
  ruleId: ElementRuleId,
  element: Partial<Omit<ElementIdentity, 'signature'>> & { signature?: Partial<ElementSignature> },
): IdentifiedFinding {
  return {
    ...base,
    id,
    ruleId,
    element: {
      selector: 'button',
      domPath: 'html > body > button',
      htmlSnippet: '<button></button>',
      ...element,
      signature: {
        tag: 'button',
        id: null,
        classes: [],
        attributes: {},
        text: '',
        ...element.signature,
      },
    },
  };
}

export function onPage(id: string, ruleId: PageRuleId): IdentifiedFinding {
  return { ...base, id, ruleId, element: null };
}

/** Alleen de id's, zodat een test in één oogopslag leesbaar is. */
export function matchIds(match: Matcher, oud: IdentifiedFinding[], nieuw: IdentifiedFinding[]) {
  const result = match(oud, nieuw);
  return {
    nieuw: result.nieuw.map((f) => f.id),
    opgelost: result.opgelost.map((f) => f.id),
    nogAanwezig: result.nogAanwezig.map((p) => `${p.oud.id}-${p.nieuw.id}`),
  };
}

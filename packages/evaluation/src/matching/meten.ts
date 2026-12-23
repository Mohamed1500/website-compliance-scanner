import type { IdentifiedFinding, Matcher, MatchResult } from '@wcs/shared';
import type { Meetpaar } from './meetparen.ts';

/** Tellingen. We tellen eerst alles op en rekenen daarna pas percentages uit. */
export interface Telling {
  /** Koppelingen die er horen te zijn. */
  verwacht: number;
  juist: number;
  /** Twee verschillende problemen aan elkaar gekoppeld. */
  verkeerd: number;
  valsNieuw: number;
  valsOpgelost: number;
  /** Alle problemen in de oude en in de nieuwe scans. */
  oud: number;
  nieuw: number;
}

export interface Cijfers {
  precision: number;
  recall: number;
  f1: number;
  valsNieuw: number;
  valsOpgelost: number;
}

/** Vergelijkt het antwoord van een matcher met de verwachte koppeling. */
export function meet(match: Matcher, paren: readonly Meetpaar[]): Telling {
  return telOp(paren.map((paar) => beoordeel(paar, match(paar.oud, paar.nieuw))));
}

export function beoordeel(
  { verwacht, oud, nieuw }: Meetpaar,
  { nogAanwezig, ...result }: MatchResult,
): Telling {
  // Een probleem herkennen we aan zijn regel en zijn plaats in de pagina
  const gebleven = verwacht.filter((v) => v.oud !== null && v.nieuw !== null);
  const partner = new Map(gebleven.map((v) => [`${v.ruleId} ${v.oud}`, `${v.ruleId} ${v.nieuw}`]));
  const geblevenNieuw = new Set(partner.values());

  const juist = nogAanwezig.filter((p) => partner.get(sleutel(p.oud)) === sleutel(p.nieuw)).length;
  return {
    verwacht: gebleven.length,
    juist,
    verkeerd: nogAanwezig.length - juist,
    valsNieuw: result.nieuw.filter((f) => geblevenNieuw.has(sleutel(f))).length,
    valsOpgelost: result.opgelost.filter((f) => partner.has(sleutel(f))).length,
    oud: oud.length,
    nieuw: nieuw.length,
  };
}

export function telOp(tellingen: readonly Telling[]): Telling {
  const som = (naam: keyof Telling) => tellingen.reduce((totaal, t) => totaal + t[naam], 0);
  return {
    verwacht: som('verwacht'),
    juist: som('juist'),
    verkeerd: som('verkeerd'),
    valsNieuw: som('valsNieuw'),
    valsOpgelost: som('valsOpgelost'),
    oud: som('oud'),
    nieuw: som('nieuw'),
  };
}

/** De metrics uit ons projectvoorstel. Zonder gemaakte koppelingen is de precision 0. */
export function berekenCijfers(t: Telling): Cijfers {
  const gemaakt = t.juist + t.verkeerd;
  return {
    precision: deel(t.juist, gemaakt),
    recall: deel(t.juist, t.verwacht),
    f1: deel(2 * t.juist, gemaakt + t.verwacht),
    valsNieuw: deel(t.valsNieuw, t.nieuw),
    valsOpgelost: deel(t.valsOpgelost, t.oud),
  };
}

function deel(aantal: number, totaal: number): number {
  return totaal === 0 ? 0 : aantal / totaal;
}

export function sleutel(finding: IdentifiedFinding): string {
  return `${finding.ruleId} ${finding.element?.domPath}`;
}

import type { IdentifiedFinding } from './finding.ts';

export type MatchStatus = 'nieuw' | 'opgelost' | 'nogAanwezig';

export type MatchAlgorithm = 'baseline' | 'multi-signal';

export interface MatchedPair {
  oud: IdentifiedFinding;
  nieuw: IdentifiedFinding;
  /** Tussen 0 en 1. */
  score: number;
}

export interface MatchResult {
  nieuw: IdentifiedFinding[];
  opgelost: IdentifiedFinding[];
  nogAanwezig: MatchedPair[];
}

/** De baseline (#15) en ons algoritme (#16) hebben allebei deze vorm. */
export type Matcher = (
  oudeFindings: readonly IdentifiedFinding[],
  nieuweFindings: readonly IdentifiedFinding[],
) => MatchResult;

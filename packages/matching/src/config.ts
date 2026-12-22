export interface MatchConfig {
  /** Hoe zwaar elk kenmerk meetelt. Gewicht 0 schakelt een kenmerk uit. */
  weights: {
    selector: number;
    domPath: number;
    tag: number;
    id: number;
    classes: number;
    attributes: number;
    text: number;
  };
  /** Vanaf deze score (0 tot 1) koppelen we twee findings. */
  threshold: number;
}

/**
 * Afgesteld op de afstelset van de mutatieset (#18), met `pnpm --filter @wcs/evaluation afstellen`.
 * Selector en tag staan uit: het DOM-pad zegt al waar het element staat. Zie docs/matching.md.
 */
export const DEFAULT_CONFIG: MatchConfig = {
  weights: { selector: 0, domPath: 1, tag: 0, id: 1, classes: 1, attributes: 1, text: 1 },
  threshold: 0.65,
};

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

/** Startwaarden, nog niet afgesteld. Dat gebeurt op de afstelset van de mutatieset (#17 en #18). */
export const DEFAULT_CONFIG: MatchConfig = {
  weights: { selector: 1, domPath: 1, tag: 1, id: 1, classes: 1, attributes: 1, text: 1 },
  threshold: 0.5,
};

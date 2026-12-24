// Elke functie geeft een getal van 0 (niets gemeen) tot 1 (gelijk).
// We vergelijken elk mogelijk paar findings. Daarom splitsen we teksten en paden vooraf één keer,
// en niet opnieuw bij elke vergelijking.

export interface PreparedText {
  text: string;
  /** Alle paren van twee opeenvolgende letters, als gesorteerde getallen. */
  pairs: number[];
}

export function prepareText(text: string): PreparedText {
  const pairs: number[] = [];
  for (let i = 0; i < text.length - 1; i++) {
    pairs.push(text.charCodeAt(i) * 65536 + text.charCodeAt(i + 1));
  }
  return { text, pairs: pairs.sort((a, b) => a - b) };
}

/** Aandeel gemeenschappelijke letterparen, bv. "Verzend" en "Verzenden" lijken sterk op elkaar. */
export function textSimilarity(a: PreparedText, b: PreparedText): number {
  if (a.text === b.text) return 1;
  if (a.pairs.length === 0 || b.pairs.length === 0) return 0;

  // Beide lijsten zijn gesorteerd, dus één keer doorlopen volstaat
  let common = 0;
  let i = 0;
  let j = 0;
  while (i < a.pairs.length && j < b.pairs.length) {
    const difference = (a.pairs[i] ?? 0) - (b.pairs[j] ?? 0);
    if (difference === 0) common++;
    if (difference <= 0) i++;
    if (difference >= 0) j++;
  }
  return (2 * common) / (a.pairs.length + b.pairs.length);
}

/** Aandeel gemeenschappelijke waarden van twee lijsten zonder dubbels. */
export function setSimilarity(a: readonly string[], b: readonly string[]): number {
  const common = a.filter((value) => b.includes(value)).length;
  return (2 * common) / (a.length + b.length);
}

/** Gemiddelde gelijkenis per attribuut. Een attribuut dat maar één element heeft, telt als 0. */
export function attributeSimilarity(
  a: ReadonlyMap<string, PreparedText>,
  b: ReadonlyMap<string, PreparedText>,
): number {
  let sum = 0;
  let common = 0;
  for (const [name, valueA] of a) {
    const valueB = b.get(name);
    if (!valueB) continue;
    common++;
    sum += textSimilarity(valueA, valueB);
  }
  return sum / (a.size + b.size - common);
}

export interface PathStep {
  /** Bv. `li:nth-child(2)`. */
  step: string;
  /** Bv. `li`. */
  tag: string;
}

/** Ook ` >>> ` scheidt twee stappen: daar begint een iframe of shadow DOM. */
export function preparePath(path: string): PathStep[] {
  return path.split(/ >(?:>>)? /).map((step) => ({ step, tag: step.split(':')[0] ?? step }));
}

/**
 * Langste gemeenschappelijke reeks stappen van twee DOM-paden. Een extra div in het midden kost
 * dus maar één stap. Zelfde tag op een andere plaats, bv. `li:nth-child(1)` en `li:nth-child(2)`,
 * telt voor de helft.
 */
export function pathSimilarity(a: readonly PathStep[], b: readonly PathStep[]): number {
  // Het begin is meestal gelijk en hoeft niet in de tabel hieronder
  let start = 0;
  while (start < a.length && start < b.length && a[start]?.step === b[start]?.step) start++;

  let previous = new Array<number>(b.length - start + 1).fill(0);
  for (const stepA of a.slice(start)) {
    const current = [0];
    for (let i = 0; i < b.length - start; i++) {
      const diagonal = (previous[i] ?? 0) + stepSimilarity(stepA, b[start + i]);
      current.push(Math.max(previous[i + 1] ?? 0, current[i] ?? 0, diagonal));
    }
    previous = current;
  }
  return (2 * (start + (previous.at(-1) ?? 0))) / (a.length + b.length);
}

function stepSimilarity(a: PathStep, b: PathStep | undefined): number {
  if (a.step === b?.step) return 1;
  return a.tag === b?.tag ? 0.5 : 0;
}

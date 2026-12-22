import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';
import { maakMutatieset } from '../index.ts';
import { MUTATIES } from './mutaties.ts';

const paren = maakMutatieset();

test('minstens 30 paren, en elke mutatie zit in beide delen', () => {
  expect(paren.length).toBeGreaterThanOrEqual(30);
  for (const deel of ['afstelset', 'testset']) {
    const gebruikt = new Set(paren.filter((paar) => paar.deel === deel).map((p) => p.mutatie));
    expect([...gebruikt].sort()).toEqual(Object.keys(MUTATIES).sort());
  }
});

test('een pagina staat nooit in beide delen', () => {
  const afstel = new Set(paren.filter((p) => p.deel === 'afstelset').map((p) => p.pagina));
  const testset = paren.filter((p) => p.deel === 'testset').map((p) => p.pagina);
  expect(testset.filter((pagina) => afstel.has(pagina))).toEqual([]);
});

test('elke keer dezelfde paren', () => {
  expect(maakMutatieset()).toEqual(paren);
});

test.each(paren)('$naam', ({ oudeHtml, nieuweHtml, verwacht, mutatie }) => {
  expect(nieuweHtml).not.toBe(oudeHtml);

  // De browser leest de HTML opnieuw in. Elk pad moet dan nog naar precies één element wijzen.
  for (const [html, kant] of [
    [oudeHtml, 'oud'],
    [nieuweHtml, 'nieuw'],
  ] as const) {
    const { document } = new JSDOM(html).window;
    const paden = verwacht.flatMap((koppeling) => koppeling[kant] ?? []);
    expect(new Set(paden).size).toBe(paden.length);
    for (const pad of paden) expect(document.querySelectorAll(pad)).toHaveLength(1);
    expect(document.querySelector('[data-fout], [id*="-fout-"]')).toBeNull();
  }

  const heeftNieuw = verwacht.some((k) => k.oud === null);
  const heeftOpgelost = verwacht.some((k) => k.nieuw === null);
  expect(heeftNieuw).toBe(['overtreding-erbij', 'overtreding-vervangen'].includes(mutatie));
  expect(heeftOpgelost).toBe(['overtreding-weg', 'overtreding-vervangen'].includes(mutatie));
});

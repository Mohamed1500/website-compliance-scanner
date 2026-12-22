// Schrijft de mutatieset naar packages/evaluation/dist/mutatieset, om ze te bekijken in de browser.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { maakMutatieset } from './index.ts';

const map = new URL('../../dist/mutatieset/', import.meta.url);
rmSync(map, { recursive: true, force: true });
mkdirSync(map, { recursive: true });

const paren = maakMutatieset();
for (const { naam, oudeHtml, nieuweHtml } of paren) {
  writeFileSync(new URL(`${naam}.oud.html`, map), oudeHtml);
  writeFileSync(new URL(`${naam}.nieuw.html`, map), nieuweHtml);
}

const overzicht = paren.map(({ oudeHtml, nieuweHtml, ...rest }) => rest);
writeFileSync(new URL('expected-mapping.json', map), `${JSON.stringify(overzicht, null, 2)}\n`);
console.log(`${paren.length} paren geschreven naar packages/evaluation/dist/mutatieset`);

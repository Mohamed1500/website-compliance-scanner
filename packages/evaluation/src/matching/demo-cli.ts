// Demo: toont de vergelijking van één paar uit de mutatieset. Heeft geen internet of database nodig.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { maakMutatieset } from '../mutatieset/index.ts';
import { toonPaar, toonTestset } from './demo.ts';
import { laadMeetparen } from './meetparen.ts';

const naam = process.argv[2] ?? 'webwinkel--extra-div';
const meetparen = laadMeetparen();
const paar = meetparen.find((p) => p.naam === naam);
const bron = maakMutatieset().find((p) => p.naam === naam);

if (paar && bron) {
  const map = new URL('../../dist/demo/', import.meta.url);
  mkdirSync(map, { recursive: true });
  writeFileSync(new URL('oud.html', map), bron.oudeHtml);
  writeFileSync(new URL('nieuw.html', map), bron.nieuweHtml);
  writeFileSync(
    new URL('index.html', map),
    `<!DOCTYPE html>
<html lang="nl">
<meta charset="utf-8">
<title>${naam}</title>
<style>
  body { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; font-family: sans-serif; }
  iframe { width: 100%; height: 85vh; border: 1px solid #767676; }
</style>
<h1>Oud</h1>
<h1>Nieuw</h1>
<iframe src="oud.html" title="Oude pagina"></iframe>
<iframe src="nieuw.html" title="Nieuwe pagina"></iframe>
</html>
`,
  );

  console.log(`Paar: ${naam} (${paar.deel})`);
  console.log(`Pagina's naast elkaar: ${fileURLToPath(new URL('index.html', map))}\n`);
  console.log(`${toonPaar(paar)}\n\n${toonTestset(meetparen)}`);
} else {
  console.error(`Onbekend paar: ${naam}\n\nKies uit:\n${meetparen.map((p) => p.naam).join('\n')}`);
  process.exitCode = 1;
}

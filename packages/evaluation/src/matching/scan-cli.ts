// Scant alle pagina's van de mutatieset in Chromium en bewaart de findings in data/meetparen.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import type { IdentifiedFinding } from '@wcs/shared';
import { chromium } from 'playwright';
import { maakMutatieset, type Paar } from '../mutatieset/index.ts';
import { MEETPAREN_BESTAND, type Meetpaar } from './meetparen.ts';
import { scanVoorMeting } from './scan.ts';

const URL_TESTPAGINA = 'https://mutatieset.test/';

// Zonder CHROMIUM_PATH gebruikt Playwright de browser van `playwright install chromium`
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext();
const mutatieset = maakMutatieset();
const paren: Meetpaar[] = [];
try {
  // Vier tegelijk: sneller, en de volgorde blijft gelijk
  for (let i = 0; i < mutatieset.length; i += 4) {
    paren.push(...(await Promise.all(mutatieset.slice(i, i + 4).map(scanPaar))));
  }
} finally {
  await browser.close();
}

mkdirSync(new URL('.', MEETPAREN_BESTAND), { recursive: true });
// Eén paar per regel, zodat een wijziging leesbaar blijft in Git
const regels = paren.map((paar) => JSON.stringify(paar)).join(',\n');
writeFileSync(MEETPAREN_BESTAND, `[\n${regels}\n]\n`);
console.log(`${paren.length} paren gescand, alle findings zijn de verwachte`);

async function scanPaar({ oudeHtml, nieuweHtml, ...paar }: Paar): Promise<Meetpaar> {
  const oud = await scan(oudeHtml, 'oud-');
  const nieuw = await scan(nieuweHtml, 'nieuw-');
  controleer(paar.naam, oud, paar.verwacht, 'oud');
  controleer(paar.naam, nieuw, paar.verwacht, 'nieuw');
  return { ...paar, oud, nieuw };
}

async function scan(html: string, prefix: string) {
  const page = await context.newPage();
  // Niets van het internet laden: alleen onze eigen HTML
  await page.route('**/*', (route) =>
    route.request().url() === URL_TESTPAGINA
      ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      : route.abort(),
  );
  await page.goto(URL_TESTPAGINA);
  const findings = await scanVoorMeting(page, prefix);
  await page.close();
  return findings;
}

/** Anders meten we fouten van de detectie mee met die van de matching. */
function controleer(
  naam: string,
  findings: IdentifiedFinding[],
  verwacht: Paar['verwacht'],
  kant: 'oud' | 'nieuw',
): void {
  const gevonden = findings.map((f) => `${f.ruleId} ${f.element?.domPath}`).sort();
  const gewenst = verwacht
    .filter((koppeling) => koppeling[kant] !== null)
    .map((koppeling) => `${koppeling.ruleId} ${koppeling[kant]}`)
    .sort();
  if (gevonden.join('\n') !== gewenst.join('\n')) {
    throw new Error(`${naam} (${kant}): andere findings dan verwacht`);
  }
}

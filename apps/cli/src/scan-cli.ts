// Scant één pagina, toont de fouten en bewaart de scan. Gebruik: pnpm scan <url>
import { existsSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { testsiteFromEnv } from '@wcs/security';
import type { ScanErrorCode } from '@wcs/shared';
import { formatFinding, printable } from './print.ts';
import { scanUrl } from './scan.ts';
import { saveScan } from './store.ts';

const EXAMPLE = 'http://127.0.0.1:4000/pages/demo.html';

const ERRORS: Record<ScanErrorCode, string> = {
  timeout: 'De pagina is te traag of te groot.',
  dns: 'Het domein bestaat niet of is niet gevonden.',
  blocked: 'Dit adres mogen we niet scannen.',
  'not-html': 'Dit is geen HTML-pagina.',
  'http-error': 'De server is onbereikbaar of geeft een fout.',
  internal: 'Er ging iets mis in de scanner zelf.',
};

const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.argv[2];
if (!url) {
  console.log(`Gebruik: pnpm scan <url>

Voorbeeld met onze eigen testsite: pnpm scan ${EXAMPLE}
Daarna vergelijk je de laatste twee scans van een pagina met: pnpm compare`);
} else {
  try {
    await scan(url);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

async function scan(input: string): Promise<void> {
  const url = withProtocol(input);
  const start = performance.now();
  const result = await scanUrl(url, { allowedTestsite: testsiteFromEnv() });
  const seconds = ((performance.now() - start) / 1000).toFixed(1);

  if (!result.ok) {
    console.error(`Scan mislukt na ${seconds} s: ${ERRORS[result.errorCode]}`);
    console.error(`  Code:   ${result.errorCode}`);
    if (result.httpStatus) console.error(`  Status: ${result.httpStatus}`);
    const hint = hintFor(url, result.errorCode, result.httpStatus, String(result.cause));
    if (hint) console.error(`\n${hint}`);
    else if (result.errorCode === 'internal') console.error(result.cause);
    process.exitCode = 1;
    return;
  }

  const { title, scan } = result.value;
  const violations = scan.findings.filter(({ outcome }) => outcome === 'violation');
  const incomplete = scan.findings.filter(({ outcome }) => outcome === 'incomplete');

  console.log(`Pagina gescand in ${seconds} s met axe-core ${scan.axeVersion}`);
  console.log(`  Titel: ${printable(title) || '(geen)'}`);
  console.log(`  URL:   ${scan.finalUrl}`);
  console.log(`\n${violations.length} ${violations.length === 1 ? 'fout' : 'fouten'} gevonden`);
  for (const [i, finding] of violations.entries()) console.log(formatFinding(finding, i));
  if (incomplete.length > 0) {
    console.log(`\n${incomplete.length} zelf na te kijken (axe-core is niet zeker)`);
    for (const [i, finding] of incomplete.entries()) console.log(formatFinding(finding, i));
  }
  console.log(
    '\nGecontroleerd: 5 WCAG-regels en de formulieren. Dat bewijst niet dat de pagina volledig toegankelijk is.',
  );
  console.log('De controle van de securityheaders komt in #8.');
  console.log(`\nBewaard in ${relative(process.cwd(), saveScan(scan))}`);
  console.log('Vergelijk met de vorige scan van deze pagina: pnpm compare');
}

/** `ehb.be` wordt `https://ehb.be`. Onze testsite draait op http. */
function withProtocol(input: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(input)) return input;
  const local = /^(127\.0\.0\.1|localhost)(:|\/|$)/i.test(input);
  return `${local ? 'http' : 'https'}://${input}`;
}

/** Wat je zelf kunt doen aan de fouten die op een nieuwe pc het vaakst voorkomen. */
function hintFor(
  url: string,
  errorCode: ScanErrorCode,
  httpStatus: number | null,
  cause: string,
): string | null {
  if (cause.includes("Executable doesn't exist")) {
    return 'Chromium ontbreekt. Voer één keer uit:\n  pnpm --filter @wcs/engine exec playwright install chromium';
  }
  const local = URL.canParse(url) && ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
  if (local && errorCode === 'blocked') {
    return `Onze eigen testsite scannen? Zet deze regel in .env en gebruik 127.0.0.1, niet localhost:
  SSRF_ALLOW_TESTSITE=127.0.0.1:4000`;
  }
  if (local && errorCode === 'http-error' && httpStatus === null) {
    return 'Draait de testsite? Start ze in een tweede terminal:\n  pnpm --filter @wcs/testsite dev';
  }
  return null;
}

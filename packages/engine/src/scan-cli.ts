// Opent één pagina zoals een echte scan. Gebruik: pnpm scan http://127.0.0.1:4000/pages/label.html
import { testsiteFromEnv } from '@wcs/security';
import type { ScanErrorCode } from '@wcs/shared';
import { scanPage } from './scan-page.ts';

const MESSAGES: Record<ScanErrorCode, string> = {
  timeout: 'De pagina is te traag of te groot.',
  dns: 'Het domein bestaat niet of is niet gevonden.',
  blocked: 'Dit adres mogen we niet scannen.',
  'not-html': 'Dit is geen HTML-pagina.',
  'http-error': 'De server is onbereikbaar of geeft een fout.',
  internal: 'Er ging iets mis in de scanner zelf.',
};

const url = process.argv[2];
if (!url) {
  console.error('Gebruik: pnpm scan <url>');
  process.exit(2);
}

const start = performance.now();
const result = await scanPage(url, ({ page }) => page.title(), {
  allowedTestsite: testsiteFromEnv(),
});
const seconds = ((performance.now() - start) / 1000).toFixed(1);

if (result.ok) {
  console.log(`Pagina geladen in ${seconds} s`);
  console.log(`  Titel:  ${result.value || '(geen)'}`);
  console.log(`  URL:    ${result.finalUrl}`);
  console.log(`  Status: ${result.httpStatus}`);
  console.log('De controles op fouten komen in #7, #8 en #9.');
} else {
  console.error(`Scan mislukt na ${seconds} s: ${MESSAGES[result.errorCode]}`);
  console.error(`  Code:   ${result.errorCode}`);
  if (result.httpStatus) console.error(`  Status: ${result.httpStatus}`);
  if (result.errorCode === 'internal') console.error(result.cause);
  process.exitCode = 1;
}

// Scant één pagina en toont de fouten. Gebruik: pnpm scan http://127.0.0.1:4000/pages/label.html
import { testsiteFromEnv } from '@wcs/security';
import { type Finding, type RuleId, RULES, type ScanErrorCode } from '@wcs/shared';
import { checkAccessibility } from './axe.ts';
import { checkForms } from './forms.ts';
import { scanPage } from './scan-page.ts';

const ERRORS: Record<ScanErrorCode, string> = {
  timeout: 'De pagina is te traag of te groot.',
  dns: 'Het domein bestaat niet of is niet gevonden.',
  blocked: 'Dit adres mogen we niet scannen.',
  'not-html': 'Dit is geen HTML-pagina.',
  'http-error': 'De server is onbereikbaar of geeft een fout.',
  internal: 'Er ging iets mis in de scanner zelf.',
};

/** De uitleg van axe-core is Engels en technisch. */
const PLAIN: Partial<Record<RuleId, string>> = {
  'color-contrast': 'Tekst heeft te weinig contrast met de achtergrond',
  'image-alt': 'Afbeelding heeft geen alternatieve tekst',
  label: 'Invoerveld heeft geen gekoppeld label',
  'button-name': 'Knop heeft geen naam',
  'document-title': 'Pagina heeft geen titel',
};

const url = process.argv[2];
if (!url) {
  console.error('Gebruik: pnpm scan <url>');
  process.exit(2);
}

const start = performance.now();
const result = await scanPage(
  url,
  async ({ page }) => {
    const { findings, axeVersion } = await checkAccessibility(page);
    return {
      title: await page.title(),
      findings: [...findings, ...(await checkForms(page))],
      axeVersion,
    };
  },
  { allowedTestsite: testsiteFromEnv() },
);
const seconds = ((performance.now() - start) / 1000).toFixed(1);

if (result.ok) {
  const { title, findings, axeVersion } = result.value;
  const violations = findings.filter(({ outcome }) => outcome === 'violation');
  const incomplete = findings.filter(({ outcome }) => outcome === 'incomplete');

  console.log(`Pagina gescand in ${seconds} s met axe-core ${axeVersion}`);
  console.log(`  Titel: ${printable(title) || '(geen)'}`);
  console.log(`  URL:   ${result.finalUrl}`);
  console.log(`\n${violations.length} ${violations.length === 1 ? 'fout' : 'fouten'} gevonden`);
  violations.forEach(print);
  if (incomplete.length > 0) {
    console.log(`\n${incomplete.length} zelf na te kijken (axe-core is niet zeker)`);
    incomplete.forEach(print);
  }
  console.log(
    '\nGecontroleerd: 5 WCAG-regels en de formulieren. Dat bewijst niet dat de pagina volledig toegankelijk is.',
  );
  console.log('De controle van de securityheaders komt in #8.');
} else {
  console.error(`Scan mislukt na ${seconds} s: ${ERRORS[result.errorCode]}`);
  console.error(`  Code:   ${result.errorCode}`);
  if (result.httpStatus) console.error(`  Status: ${result.httpStatus}`);
  if (result.errorCode === 'internal') console.error(result.cause);
  process.exitCode = 1;
}

function print({ ruleId, message, element, details }: Finding, index: number): void {
  const { wcag } = RULES[ruleId];
  const ratio = details.contrastRatio
    ? ` (${details.contrastRatio}:1, nodig: ${details.expectedContrastRatio})`
    : '';
  console.log(`  ${index + 1}. ${PLAIN[ruleId] ?? message}${ratio}`);
  console.log(`     Regel: ${ruleId}${wcag ? ` (WCAG ${wcag})` : ''}`);
  if (details.target) console.log(`     Naar:  ${printable(String(details.target))}`);
  console.log(`     Waar:  ${printable(element?.selector ?? 'hele pagina')}`);
}

/** Tekst van een vreemde site kan stuurcodes bevatten die de terminal uitvoert. */
function printable(text: string): string {
  return text.replace(/\p{Cc}/gu, ' ').trim();
}

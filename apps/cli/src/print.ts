import { type Finding, type MatchedPair, RULES, type RuleId } from '@wcs/shared';
import type { ScanComparison } from './compare.ts';
import type { SavedScan } from './store.ts';

/** De uitleg van axe-core is Engels en technisch. */
const PLAIN: Partial<Record<RuleId, string>> = {
  'color-contrast': 'Tekst heeft te weinig contrast met de achtergrond',
  'image-alt': 'Afbeelding heeft geen alternatieve tekst',
  label: 'Invoerveld heeft geen gekoppeld label',
  'button-name': 'Knop heeft geen naam',
  'document-title': 'Pagina heeft geen titel',
};

export function formatFinding({ ruleId, message, element, details }: Finding, index: number) {
  const { wcag } = RULES[ruleId];
  const ratio = details.contrastRatio
    ? ` (${details.contrastRatio}:1, nodig: ${details.expectedContrastRatio})`
    : '';
  return [
    `  ${index + 1}. ${PLAIN[ruleId] ?? message}${ratio}`,
    `     Regel: ${ruleId}${wcag ? ` (WCAG ${wcag})` : ''}`,
    ...(details.target ? [`     Naar:  ${printable(String(details.target))}`] : []),
    `     Waar:  ${printable(element?.selector ?? 'hele pagina')}`,
  ].join('\n');
}

function formatPair(pair: MatchedPair, index: number): string {
  const lines = [formatFinding(pair.nieuw, index)];
  const before = pair.oud.element?.selector;
  if (before !== pair.nieuw.element?.selector) lines.push(`     Was:   ${printable(before ?? '')}`);
  lines.push(`     Score: ${pair.score.toFixed(2).replace('.', ',')}`);
  return lines.join('\n');
}

export function formatComparison(
  oud: SavedScan,
  nieuw: SavedScan,
  { nieuw: added, opgelost, nogAanwezig, onzeker, skippedRules, baseline }: ScanComparison,
): string {
  const parts = [
    [
      `Pagina: ${printable(nieuw.url)}`,
      `Oud:    ${formatDate(oud.createdAt)}`,
      `Nieuw:  ${formatDate(nieuw.createdAt)}`,
    ].join('\n'),
  ];

  const warnings = [
    oud.finalUrl !== nieuw.finalUrl &&
      `De pagina stuurde door naar een ander adres: eerst ${printable(oud.finalUrl)}, nu ${printable(nieuw.finalUrl)}`,
    oud.axeVersion !== nieuw.axeVersion &&
      `De scans gebruikten een andere versie van axe-core (${oud.axeVersion} en ${nieuw.axeVersion}).`,
    skippedRules.length > 0 &&
      `Niet vergeleken, want maar één scan controleerde dit: ${skippedRules.join(', ')}`,
  ].filter((warning) => warning !== false);
  if (warnings.length > 0) parts.push(warnings.map((text) => `Let op: ${text}`).join('\n'));

  parts.push(section('NIEUW', added.map(formatFinding)));
  parts.push(section('OPGELOST', opgelost.map(formatFinding)));
  parts.push(section('NOG AANWEZIG', nogAanwezig.map(formatPair)));
  if (onzeker.length > 0) {
    parts.push(
      section('ZELF NA TE KIJKEN, axe-core is niet meer zeker', onzeker.map(formatFinding)),
    );
  }

  parts.push(
    [
      'Ter vergelijking          Nieuw  Opgelost  Nog aanwezig',
      row('Eigen algoritme', added.length, opgelost.length + onzeker.length, nogAanwezig.length),
      row(
        'Baseline (enkel selector)',
        baseline.nieuw.length,
        baseline.opgelost.length,
        baseline.nogAanwezig.length,
      ),
    ].join('\n'),
  );
  return parts.join('\n\n');
}

function section(title: string, items: string[]): string {
  return [`${title} (${items.length})`, ...items].join('\n');
}

function row(name: string, added: number, solved: number, present: number): string {
  return `${name.padEnd(25)} ${String(added).padStart(5)}  ${String(solved).padStart(8)}  ${String(present).padStart(12)}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('nl-BE');
}

/** Tekst van een vreemde site kan stuurcodes bevatten die de terminal uitvoert. */
export function printable(text: string): string {
  return text.replace(/\p{Cc}/gu, ' ').trim();
}

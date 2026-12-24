import { randomUUID } from 'node:crypto';
import {
  checkAccessibility,
  checkForms,
  type ScanOptions,
  type ScanResult,
  scanPage,
} from '@wcs/engine';
import { normalizeUrl, RULES, type RuleId } from '@wcs/shared';
import type { SavedScan } from './store.ts';

/** Wat de scanner nu controleert. Vul aan als #8 klaar is. */
const CHECKED_RULES = (Object.keys(RULES) as RuleId[]).filter(
  (id) => RULES[id].category === 'a11y' || id === 'form-http-action',
);

/** Scant een pagina en maakt er een scan van die we kunnen bewaren. */
export function scanUrl(
  url: string,
  options: ScanOptions = {},
): Promise<ScanResult<{ title: string; scan: SavedScan }>> {
  return scanPage(
    url,
    async ({ page, finalUrl }) => {
      const { findings, axeVersion } = await checkAccessibility(page);
      const formFindings = await checkForms(page);
      const scan: SavedScan = {
        id: randomUUID(),
        url: normalizeUrl(url),
        finalUrl,
        createdAt: new Date().toISOString(),
        axeVersion,
        rules: CHECKED_RULES,
        findings: [...findings, ...formFindings].map((finding) => ({
          ...finding,
          id: randomUUID(),
        })),
      };
      return { title: await page.title(), scan };
    },
    options,
  );
}

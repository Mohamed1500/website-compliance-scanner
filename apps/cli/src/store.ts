import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IdentifiedFinding, RuleId } from '@wcs/shared';

/** Hier komen de scans zolang er geen database is (#10). De map staat niet op GitHub. */
export const SCANS_DIR = fileURLToPath(new URL('../../../scans/', import.meta.url));

/** Eén geslaagde scan. Mislukte scans bewaren we niet: daarmee mag je niet vergelijken. */
export interface SavedScan {
  id: string;
  /** Resultaat van normalizeUrl. Twee scans met dezelfde `url` gaan over dezelfde pagina. */
  url: string;
  /** De URL na redirects. */
  finalUrl: string;
  createdAt: string;
  axeVersion: string;
  /** Welke regels deze scan controleerde. Later komen #8 en #9 erbij. */
  rules: RuleId[];
  findings: IdentifiedFinding[];
}

/** Bewaart een scan en geeft het pad van het bestand terug. */
export function saveScan(scan: SavedScan, dir = SCANS_DIR): string {
  mkdirSync(dir, { recursive: true });
  // Het Zweedse formaat is 2026-12-24 12:03:05. Windows laat geen `:` toe in een bestandsnaam.
  const time = new Date(scan.createdAt).toLocaleString('sv-SE').replace(/\D+/g, '-');
  const page = scan.url
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9.]+/gi, '-')
    .slice(0, 60);
  const file = join(dir, `${time}_${page}_${scan.id.slice(0, 4)}.json`);
  writeFileSync(file, `${JSON.stringify(scan, null, 2)}\n`);
  return file;
}

export function loadScan(file: string): SavedScan {
  let scan: SavedScan;
  try {
    scan = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`Kan dit bestand niet lezen: ${file}`);
  }
  if (!scan?.url || !Array.isArray(scan.findings) || !Array.isArray(scan.rules)) {
    throw new Error(`Dit is geen bewaarde scan: ${basename(file)}`);
  }
  return scan;
}

/** De laatste scan en de scan daarvoor van dezelfde pagina. */
export function lastTwoScans(dir = SCANS_DIR): [oud: SavedScan, nieuw: SavedScan] {
  let files: string[] = [];
  try {
    files = readdirSync(dir).filter((name) => name.endsWith('.json'));
  } catch {
    // De map bestaat pas na de eerste scan
  }
  const scans = files.map((name) => loadScan(join(dir, name))).sort(byDate);
  const nieuw = scans.at(-1);
  if (!nieuw) throw new Error('Er zijn nog geen scans. Voer eerst uit: pnpm scan <url>');

  const oud = scans.filter(({ id, url }) => url === nieuw.url && id !== nieuw.id).at(-1);
  if (!oud) {
    throw new Error(`Er is nog maar één scan van ${nieuw.url}\nScan die pagina nog een keer.`);
  }
  return [oud, nieuw];
}

export function byDate(a: SavedScan, b: SavedScan): number {
  return Date.parse(a.createdAt) - Date.parse(b.createdAt);
}

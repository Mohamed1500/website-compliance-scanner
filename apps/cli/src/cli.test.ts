import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import type { IdentifiedFinding, Outcome } from '@wcs/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { compareScans } from './compare.ts';
import { formatComparison, formatFinding } from './print.ts';
import { scanUrl } from './scan.ts';
import { lastTwoScans, loadScan, type SavedScan, saveScan } from './store.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'wcs-'));
  return () => rmSync(dir, { recursive: true });
});

function button(name: string, outcome: Outcome = 'violation'): IdentifiedFinding {
  return {
    id: name,
    ruleId: 'color-contrast',
    outcome,
    severity: 'serious',
    message: '',
    details: {},
    element: {
      selector: `#${name}`,
      domPath: `html > body > button`,
      signature: { tag: 'button', id: name, classes: [name], attributes: {}, text: name },
      htmlSnippet: '',
    },
  };
}

function scanAt(minute: number, changes: Partial<SavedScan> = {}): SavedScan {
  return {
    id: `scan-${minute}`,
    url: 'https://voorbeeld.be/',
    finalUrl: 'https://voorbeeld.be/',
    createdAt: new Date(Date.UTC(2026, 11, 24, 12, minute)).toISOString(),
    axeVersion: '4.14.1',
    rules: ['color-contrast'],
    findings: [],
    ...changes,
  };
}

describe('bewaren', () => {
  test('een bewaarde scan komt ongewijzigd terug, met een naam die op Windows mag', () => {
    const scan = scanAt(0, { url: 'http://127.0.0.1:4000/a?b=*"<c>', findings: [button('koop')] });
    const file = saveScan(scan, dir);
    expect(loadScan(file)).toEqual(scan);
    expect(basename(file)).toMatch(/^[\w.-]+\.json$/);
  });

  test('neemt de laatste twee scans van de pagina die het laatst gescand is', () => {
    const other = { url: 'https://anders.be/' };
    for (const scan of [scanAt(3), scanAt(1), scanAt(0), scanAt(2, other)]) saveScan(scan, dir);
    expect(lastTwoScans(dir).map(({ id }) => id)).toEqual(['scan-1', 'scan-3']);
  });

  test('zegt wat er ontbreekt als er te weinig scans zijn', () => {
    expect(() => lastTwoScans(join(dir, 'bestaat-niet'))).toThrow('nog geen scans');
    saveScan(scanAt(0), dir);
    expect(() => lastTwoScans(dir)).toThrow('nog maar één scan');
  });

  test.each(['geen json', '{}', 'null'])('weigert een bestand met %s', (content) => {
    const file = join(dir, 'fout.json');
    writeFileSync(file, content);
    expect(() => loadScan(file)).toThrow('fout.json');
  });
});

describe('vergelijken', () => {
  test('weigert twee verschillende pagina’s en twee keer dezelfde scan', () => {
    expect(() => compareScans(scanAt(0), scanAt(1, { url: 'https://anders.be/' }))).toThrow(
      'verschillende',
    );
    expect(() => compareScans(scanAt(0), scanAt(0))).toThrow('dezelfde scan');
  });

  test('een fout waarvan axe niet meer zeker is, is niet opgelost', () => {
    const result = compareScans(
      scanAt(0, { findings: [button('koop'), button('zoek')] }),
      scanAt(1, { findings: [button('koop', 'incomplete')] }),
    );
    expect(result.onzeker.map(({ id }) => id)).toEqual(['koop']);
    expect(result.opgelost.map(({ id }) => id)).toEqual(['zoek']);
    expect(result.nieuw).toEqual([]);
  });

  test('een regel die er later bijkwam, geeft geen valse nieuwe problemen', () => {
    const csp: IdentifiedFinding = {
      id: 'csp',
      ruleId: 'csp',
      outcome: 'violation',
      severity: 'serious',
      message: '',
      details: {},
      element: null,
    };
    const oud = scanAt(0);
    const nieuw = scanAt(1, { rules: ['color-contrast', 'csp'], findings: [csp] });
    const result = compareScans(oud, nieuw);
    expect(result).toMatchObject({ nieuw: [], skippedRules: ['csp'] });
    expect(formatComparison(oud, nieuw, result)).toContain('Niet vergeleken');
  });

  test('stuurcodes van een vreemde site komen niet in de terminal', () => {
    const finding = button('koop');
    if (finding.element) finding.element.selector = '\u001b[2Jkoop';
    const oud = scanAt(0);
    const nieuw = scanAt(1, { findings: [finding] });
    expect(formatComparison(oud, nieuw, compareScans(oud, nieuw))).not.toContain('\u001b');
  });
});

describe('scannen, pagina wijzigen, opnieuw scannen', () => {
  // Dezelfde stappen als in docs/scans-vergelijken.md
  const page = readFileSync(new URL('../../testsite/pages/demo.html', import.meta.url), 'utf8');
  let html = page;
  let server: Server;
  let testsite: string;

  beforeAll(async () => {
    server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    testsite = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  async function scanAndSave() {
    const result = await scanUrl(`http://${testsite}/`, { allowedTestsite: testsite });
    if (!result.ok) throw result.cause;
    saveScan(result.value.scan, dir);
  }

  test('een onveilig formulier zit in de bewaarde scan', { timeout: 30_000 }, async () => {
    html = '<title>Contact</title><form action="http://example.com/login"></form>';
    const result = await scanUrl(`http://${testsite}/`, { allowedTestsite: testsite });
    html = page;
    if (!result.ok) throw result.cause;
    const { rules, findings } = result.value.scan;
    expect(rules).toContain('form-http-action');
    expect(findings).toMatchObject([{ ruleId: 'form-http-action' }]);
    expect(findings.map(formatFinding).join()).toContain('Naar:  http://example.com/login');
  });

  test('toont wat nieuw, opgelost en nog aanwezig is', { timeout: 30_000 }, async () => {
    await scanAndSave();
    html = page
      // Opgelost: de koersfiets krijgt een alternatieve tekst
      .replace('src="/koersfiets.png"', 'src="/koersfiets.png" alt="Blauwe koersfiets"')
      // Nieuw: een invoerveld zonder label. De extra fiets staat vooraan, dus alle andere schuiven op.
      .replace('<ul>', '<ul><li><h2>Plooifiets</h2><input type="number" /></li>');
    await scanAndSave();

    const [oud, nieuw] = lastTwoScans(dir);
    const result = compareScans(oud, nieuw);
    expect(result.nieuw).toMatchObject([{ ruleId: 'label' }]);
    expect(result.opgelost).toMatchObject([
      { ruleId: 'image-alt', element: { signature: { attributes: { src: '/koersfiets.png' } } } },
    ]);
    // Elk probleem moet aan zichzelf gekoppeld zijn, niet aan dat van een andere fiets
    const key = ({ ruleId, element }: IdentifiedFinding) =>
      [ruleId, element?.signature.attributes.src, element?.signature.text].join(' ');
    expect(result.nogAanwezig).toHaveLength(5);
    expect(result.baseline.nieuw).toHaveLength(3);
    expect(result.baseline.opgelost).toHaveLength(3);
    for (const { oud, nieuw } of result.nogAanwezig) expect(key(nieuw)).toBe(key(oud));
  });
});

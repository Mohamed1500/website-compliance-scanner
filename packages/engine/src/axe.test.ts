import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type Finding, RULES, type RuleId } from '@wcs/shared';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { runAxe } from './axe.ts';
import { checkAccessibility, checkForms, scanPage } from './index.ts';

const TESTSITE = new URL('../../../apps/testsite/', import.meta.url);
const EXPECTED: Record<string, { ruleId: string; selector: string | null }[]> = JSON.parse(
  readFileSync(new URL('expected.json', TESTSITE), 'utf8'),
);

const html = (body: string) =>
  `<!DOCTYPE html><html lang="nl"><title>Test</title><body>${body}</body></html>`;

const PAGES: Record<string, string> = {
  '/kenmerken': html(`<main>
    <a href="/"><img class="b a b" src="/foto.png?gebruiker=jan#x" name="foto"></a>
    <button class="icoon" type="button"><i></i></button>
  </main>`),
  '/data-uri': html(`<img src="data:image/gif;base64,${'A'.repeat(5000)}">`),
  '/form-met-id-veld': html(
    '<form id="bestelling" style="color:#ccc">Bestel hier<input name="id" aria-label="Nummer"></form>',
  ),
  '/verloop': html(
    '<p style="color:#777;background:linear-gradient(#fff,#000)">Tekst op een verloop</p>',
  ),
  '/iframe': html('<iframe title="kader" src="/kenmerken"></iframe>'),
  '/shadow': html(`<div id="kaart"></div><script>
    document.querySelector('#kaart').attachShadow({ mode: 'open' }).innerHTML =
      '<button class="diep"></button>';
  </script>`),
  '/geweigerd-iframe': html(
    '<iframe title="kader" src="http://10.0.0.1/"></iframe><button></button>',
  ),
  '/formulieren': html(`
    <form id="fout-relatief" action="/login?gebruiker=jan#x">
      <input type="hidden" name="action" value="a"><input type="hidden" name="id" value="1">
    </form>
    <form id="fout-zonder-action"></form>
    <form id="fout-leeg" action=""></form>
    <form id="fout-verborgen" action="http://example.com/" hidden></form>
    <form id="ok" action="https://example.com/">
      <input id="fout-input" type="submit" value="Ok" formaction=" http://example.com/">
      <button id="ok-geen-verzendknop" type="button" formaction="http://example.com/">Ok</button>
      <button id="ok-sluit" formmethod="dialog" formaction="http://example.com/">Ok</button>
    </form>
    <button id="fout-erbuiten" form="ok" formaction="http://example.com/">Ok</button>
    <button id="ok-zonder-formulier" formaction="http://example.com/">Ok</button>
    <form id="ok-dialog" method="DIALOG" action="http://example.com/"></form>
    <form id="ok-mail" action="mailto:jan@example.com"></form>
    <form id="ok-ongeldig" action="http://"></form>`),
  '/formulier-base': html('<base href="https://example.com/"><form action="/login"></form>'),
  '/formulier-iframe': html('<iframe title="kader" src="/pages/forms-http.html"></iframe>'),
  '/formulier-shadow': html(`<div id="kaart"></div><script>
    document.querySelector('#kaart').attachShadow({ mode: 'open' }).innerHTML =
      '<form action="http://example.com/"></form>';
  </script>`),
  '/goed': html(
    '<main><h1>Alles goed</h1><form action="https://example.com/"><button>Verstuur</button></form></main>',
  ),
};

let server: Server;
let testsite: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = req.url ?? '/';
    const name = path.replace('/pages/', '');
    const body = name in EXPECTED ? readFileSync(new URL(`pages/${name}`, TESTSITE)) : PAGES[path];
    if (!body) return void res.writeHead(404).end();
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      // Een strenge CSP mag de scanner niet hinderen
      ...(path === '/goed' && {
        'content-security-policy': "default-src 'none'; require-trusted-types-for 'script'",
      }),
    });
    res.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  testsite = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

async function findingsOf(path: string): Promise<Finding[]> {
  const result = await scanPage(
    `http://${testsite}${path}`,
    async ({ page }) => [...(await checkAccessibility(page)).findings, ...(await checkForms(page))],
    {
      allowedTestsite: testsite,
    },
  );
  if (!result.ok) throw result.cause;
  return result.value;
}

describe.concurrent('checkAccessibility', { timeout: 30_000 }, () => {
  test.each(Object.keys(EXPECTED))('%s: vindt precies de verwachte fouten', async (name) => {
    const findings = await findingsOf(`/pages/${name}`);
    const found = findings.map(
      ({ ruleId, outcome, element }) => `${ruleId} ${element?.selector ?? null} ${outcome}`,
    );
    const expected = EXPECTED[name]?.map(
      ({ ruleId, selector }) => `${ruleId} ${selector} violation`,
    );
    expect(found.sort()).toEqual(expected?.sort());
  });

  test('axe voert alleen onze vijf regels uit, met het juiste WCAG-nummer', async () => {
    const pages = await Promise.all(
      ['label.html', 'image-alt.html', 'button-name.html'].map((name) =>
        scanPage(`http://${testsite}/pages/${name}`, ({ page }) => runAxe(page), {
          allowedTestsite: testsite,
        }),
      ),
    );
    const rules = pages.flatMap((result) => {
      if (!result.ok) throw result.cause;
      const { passes, violations, incomplete } = result.value;
      return [...passes, ...violations, ...incomplete];
    });
    const a11y = Object.keys(RULES).filter((id) => RULES[id as RuleId].category === 'a11y');
    expect([...new Set(rules.map(({ id }) => id))].sort()).toEqual(a11y.sort());
    for (const { id, tags } of rules) {
      expect(tags).toContain(`wcag${RULES[id as RuleId].wcag?.replaceAll('.', '')}`);
    }
  });

  test('vult de kenmerken in volgens docs/datamodel.md', async () => {
    const findings = await findingsOf('/kenmerken');
    const image = findings.find(({ ruleId }) => ruleId === 'image-alt');
    expect(image).toMatchObject({
      outcome: 'violation',
      severity: 'critical',
      message: 'Images must have alternative text',
      element: {
        domPath: 'html > body > main > a:nth-child(1) > img',
        signature: {
          tag: 'img',
          id: null,
          classes: ['a', 'b'],
          attributes: { src: '/foto.png', name: 'foto' },
          text: '',
        },
      },
    });
  });

  test('een enorm attribuut wordt afgekapt', async () => {
    const [finding] = await findingsOf('/data-uri');
    expect(finding?.element?.signature.attributes.src).toHaveLength(200);
    expect(finding?.element?.htmlSnippet.length).toBeLessThanOrEqual(500);
  });

  test('een veld met de naam id verstoort de id van het formulier niet', async () => {
    const [finding] = await findingsOf('/form-met-id-veld');
    expect(finding?.element?.signature).toMatchObject({ tag: 'form', id: 'bestelling' });
  });

  test('wat axe niet zeker weet, is geen overtreding', async () => {
    const findings = await findingsOf('/verloop');
    expect(findings).toMatchObject([
      { ruleId: 'color-contrast', outcome: 'incomplete', details: { reason: 'bgGradient' } },
    ]);
  });

  test('vindt fouten in een iframe', async () => {
    const button = (await findingsOf('/iframe')).find(({ ruleId }) => ruleId === 'button-name');
    expect(button?.element?.domPath).toBe(
      'html > body > iframe >>> html > body > main > button:nth-child(2)',
    );
    expect(button?.element?.signature.classes).toEqual(['icoon']);
  });

  test('vindt fouten in een shadow DOM', async () => {
    const [button] = await findingsOf('/shadow');
    expect(button?.element?.selector).toBe('#kaart >>> button');
    expect(button?.element?.signature).toMatchObject({ tag: 'button', classes: ['diep'] });
  });

  test('een geweigerd iframe houdt de rest van de pagina niet tegen', async () => {
    const findings = await findingsOf('/geweigerd-iframe');
    expect(findings.map(({ ruleId }) => ruleId)).toEqual(['button-name']);
  });

  test('vindt elk formulier dat echt via http verstuurt', async () => {
    const findings = await findingsOf('/formulieren');
    expect(findings.map(({ element }) => element?.signature.id).sort()).toEqual([
      'fout-erbuiten',
      'fout-input',
      'fout-leeg',
      'fout-relatief',
      'fout-verborgen',
      'fout-zonder-action',
    ]);
    expect(findings.find(({ element }) => element?.signature.id === 'fout-relatief')).toMatchObject(
      {
        ruleId: 'form-http-action',
        outcome: 'violation',
        severity: 'serious',
        message: 'Formulier verstuurt via http',
        details: { target: `http://${testsite}/login` },
        element: { signature: { tag: 'form', attributes: { action: '/login' } } },
      },
    );
  });

  test('een relatief adres volgt het base-element', async () => {
    expect(await findingsOf('/formulier-base')).toEqual([]);
  });

  test('vindt formulieren in een iframe en een shadow DOM', async () => {
    const [iframe, shadow] = await Promise.all([
      findingsOf('/formulier-iframe'),
      findingsOf('/formulier-shadow'),
    ]);
    expect(iframe.map(({ element }) => element?.selector)).toEqual([
      'iframe >>> #form-fout-1',
      'iframe >>> #form-fout-2',
      'iframe >>> #formaction-fout-1',
    ]);
    expect(shadow.map(({ element }) => element?.selector)).toEqual(['#kaart >>> form']);
  });

  test('een goede pagina met een strenge CSP geeft geen fouten', async () => {
    expect(await findingsOf('/goed')).toEqual([]);
  });

  test('twee scans van dezelfde pagina geven hetzelfde', async () => {
    const [first, second] = await Promise.all([
      findingsOf('/pages/color-contrast.html'),
      findingsOf('/pages/color-contrast.html'),
    ]);
    expect(second).toEqual(first);
    expect(first[0]?.details).toHaveProperty('contrastRatio');
  });
});

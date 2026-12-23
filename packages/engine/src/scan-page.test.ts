import { createServer, type RequestListener, type Server } from 'node:http';
import { type AddressInfo, connect } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type LoadedPage, type ScanOptions, scanPage } from './index.ts';

const HTML = { 'content-type': 'text/html; charset=utf-8' };
const page = (body: string) => `<!DOCTYPE html><title>Test</title><body>${body}</body>`;

/** Een site met alles wat mis kan gaan. */
const routes: Record<string, RequestListener> = {
  '/ok': (_req, res) => res.writeHead(200, { ...HTML, 'x-test': 'ja' }).end(page('<h1>Hallo</h1>')),
  '/redirect': (_req, res) => res.writeHead(302, { location: '/ok' }).end(),
  '/redirect-js': (_req, res) =>
    res.writeHead(200, HTML).end(page('<script>location.href = "/ok"</script>')),
  '/redirect-later': (_req, res) =>
    res
      .writeHead(200, HTML)
      .end(page('<script>onload = () => setTimeout(() => (location.href = "/ok"), 100)</script>')),
  '/redirect-meta': (_req, res) =>
    res.writeHead(200, HTML).end(page('<meta http-equiv="refresh" content="0;url=/ok">')),
  '/redirect-eindeloos': (_req, res) =>
    res.writeHead(200, HTML).end(page('<script>location.href = "?" + Math.random()</script>')),
  '/redirect-intern': (_req, res) =>
    res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' }).end(),
  '/redirect-js-intern': (_req, res) =>
    res.writeHead(200, HTML).end(page('<script>location.href = "http://10.0.0.1/"</script>')),
  '/afbeelding-intern': (_req, res) =>
    res.writeHead(200, HTML).end(page('<img src="http://10.0.0.1/logo.png" alt="">')),
  '/pushstate': (_req, res) =>
    res.writeHead(200, HTML).end(page('<script>history.pushState({}, "", "/anders")</script>')),
  '/404': (_req, res) => res.writeHead(404, HTML).end(page('Niet gevonden')),
  '/500': (_req, res) => res.writeHead(500, HTML).end(page('Fout')),
  '/json': (_req, res) => res.writeHead(200, { 'content-type': 'application/json' }).end('{}'),
  '/pdf': (_req, res) => res.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF-1.4'),
  '/zonder-type': (_req, res) => res.writeHead(200).end(page('Geen content-type')),
  '/download': (_req, res) =>
    res.writeHead(200, { ...HTML, 'content-disposition': 'attachment' }).end(page('x')),
  '/leeg': (_req, res) => res.writeHead(204).end(),
  '/antwoordt-nooit': () => {},
  '/afbeelding-nooit': (_req, res) =>
    res.writeHead(200, HTML).end(page('<img src="/antwoordt-nooit" alt="">')),
  '/verbreekt': (req) => req.socket.destroy(),
  '/blokkeert': (_req, res) =>
    res.writeHead(200, HTML).end(page('<script>while (true) {}</script>')),
  '/groot': (_req, res) => res.writeHead(200, HTML).end(page('<img src="/groot.png" alt="">')),
  '/groot.png': (_req, res) =>
    res.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.alloc(200_000)),
};

let server: Server;
let origin: string;
let testsite: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    const route = routes[new URL(req.url ?? '/', 'http://x').pathname];
    if (route) route(req, res);
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  testsite = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  origin = `http://${testsite}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const title = ({ page }: LoadedPage) => page.title();

function scan(path: string, options: ScanOptions = {}) {
  return scanPage(origin + path, title, { allowedTestsite: testsite, ...options });
}

describe.concurrent('scanPage', { timeout: 30_000 }, () => {
  test('geeft de geladen pagina met de headers aan de controle', async () => {
    const result = await scanPage(
      `${origin}/ok`,
      async ({ page, response }) => ({
        kop: await page.locator('h1').textContent(),
        header: await response.headerValue('x-test'),
      }),
      { allowedTestsite: testsite },
    );
    expect(result).toEqual({
      ok: true,
      finalUrl: `${origin}/ok`,
      httpStatus: 200,
      value: { kop: 'Hallo', header: 'ja' },
    });
  });

  test('elke scan gebruikt hetzelfde venster en dezelfde user-agent', async () => {
    const result = await scanPage(
      `${origin}/ok`,
      ({ page }) => page.evaluate('[innerWidth, innerHeight, navigator.userAgent].join(" ")'),
      { allowedTestsite: testsite },
    );
    expect(result).toMatchObject({
      value: expect.stringMatching(/^1280 800 Mozilla.*WebsiteComplianceScanner\/1\.0$/),
    });
  });

  test.each(['/redirect', '/redirect-js', '/redirect-later', '/redirect-meta'])(
    '%s: scant de pagina waar de redirect eindigt',
    async (path) => {
      expect(await scan(path)).toMatchObject({ ok: true, finalUrl: `${origin}/ok` });
    },
  );

  test.each(['/pushstate', '/zonder-type', '/afbeelding-intern'])(
    '%s: lukt gewoon',
    async (path) => {
      expect(await scan(path)).toMatchObject({ ok: true, finalUrl: origin + path, value: 'Test' });
    },
  );

  test.each([
    ['/404', 'http-error', 404],
    ['/500', 'http-error', 500],
    ['/verbreekt', 'http-error', null],
    ['/json', 'not-html', 200],
    ['/pdf', 'not-html', 200],
    ['/download', 'not-html', 200],
    ['/leeg', 'not-html', 204],
    ['/redirect-intern', 'blocked', 302],
    ['/redirect-js-intern', 'blocked', 200],
  ])('%s: mislukt met %s', async (path, errorCode, httpStatus) => {
    expect(await scan(path)).toMatchObject({ ok: false, errorCode, httpStatus });
  });

  test.each(['/antwoordt-nooit', '/afbeelding-nooit', '/blokkeert', '/redirect-eindeloos'])(
    '%s: stopt na de navigatielimiet',
    async (path) => {
      expect(await scan(path, { navigationMs: 2_000 })).toMatchObject({
        ok: false,
        errorCode: 'timeout',
      });
    },
  );

  test('een te grote pagina mislukt, ook als alleen een afbeelding te groot is', async () => {
    expect(await scan('/groot', { maxTotalBytes: 100_000 })).toMatchObject({
      ok: false,
      errorCode: 'timeout',
    });
  });

  test('een controle die blijft hangen stopt na de totale limiet', async () => {
    const result = await scanPage(`${origin}/ok`, () => new Promise(() => {}), {
      allowedTestsite: testsite,
      totalMs: 4_000,
    });
    expect(result).toMatchObject({ ok: false, errorCode: 'timeout' });
  });

  test('een fout in een controle is een fout van de scanner', async () => {
    const cause = new Error('kapot');
    const result = await scanPage(`${origin}/ok`, () => Promise.reject(cause), {
      allowedTestsite: testsite,
    });
    expect(result).toMatchObject({ ok: false, errorCode: 'internal', cause });
  });

  test('een pagina die tijdens de controles verandert, geeft geen half resultaat', async () => {
    const result = await scanPage(
      `${origin}/ok`,
      async ({ page }) => {
        await page.goto(`${origin}/pushstate`);
      },
      { allowedTestsite: testsite },
    );
    expect(result).toMatchObject({ ok: false, errorCode: 'internal' });
  });

  test.each([
    ['http://127.0.0.1:1/', 'blocked'],
    ['http://169.254.169.254/', 'blocked'],
    ['http://2130706433/', 'blocked'],
    ['file:///etc/passwd', 'blocked'],
    ['geen url', 'blocked'],
  ])('weigert %s', async (url, errorCode) => {
    expect(await scanPage(url, title)).toMatchObject({ ok: false, errorCode, finalUrl: null });
  });

  test('een onbekend domein geeft dns', async () => {
    const result = await scanPage('http://bestaat-niet.test/', title, {
      resolve: () => Promise.reject(new Error('ENOTFOUND')),
    });
    expect(result).toMatchObject({ ok: false, errorCode: 'dns' });
  });

  test('een publiek domein werkt ook zonder de uitzondering voor de testsite', async () => {
    const result = await scanPage('http://voorbeeld.test/ok', title, {
      resolve: async () => [{ address: '93.184.215.14', family: 4 }],
      dial: () => connect(Number(testsite.split(':')[1]), '127.0.0.1'),
    });
    expect(result).toMatchObject({ ok: true, finalUrl: 'http://voorbeeld.test/ok', value: 'Test' });
  });
});

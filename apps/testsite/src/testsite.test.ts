import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, test } from 'vitest';
import { buildTestsite } from './testsite.ts';

const app = buildTestsite();
afterAll(() => app.close());

const get = (url: string) => app.inject({ method: 'GET', url });
const readFile = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const SECURITY_HEADERS = [
  'content-security-policy',
  'strict-transport-security',
  'x-frame-options',
  'x-content-type-options',
];

async function securityHeaders(url: string) {
  const response = await get(url);
  expect(response.statusCode).toBe(200);
  return Object.fromEntries(
    Object.entries(response.headers).filter(([name]) => SECURITY_HEADERS.includes(name)),
  );
}

describe('GET /pages/:name', () => {
  const pages = Object.keys(JSON.parse(readFile('../expected.json')));

  test.each(pages)('toont %s ongewijzigd, zonder securityheaders', async (page) => {
    const response = await get(`/pages/${page}`);

    expect(response.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(response.body).toBe(readFile(`../pages/${page}`));
    expect(await securityHeaders(`/pages/${page}`)).toEqual({});
  });

  test.each(['bestaat-niet.html', '..%2Fexpected.json'])('geeft 404 voor %s', async (page) => {
    expect((await get(`/pages/${page}`)).statusCode).toBe(404);
  });
});

describe('GET /headers', () => {
  test('stuurt zonder parameters geen enkele securityheader', async () => {
    expect(await securityHeaders('/headers')).toEqual({});
  });

  test('combineert parameters: wel HSTS en XFO, geen CSP en nosniff', async () => {
    expect(await securityHeaders('/headers?csp=none&hsts=on&xfo=deny&nosniff=off')).toEqual({
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      'x-frame-options': 'DENY',
    });
  });

  test.each([
    [
      'csp=strict',
      'content-security-policy',
      "default-src 'self'; object-src 'none'; base-uri 'none'",
    ],
    [
      'csp=unsafe',
      'content-security-policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    ],
    ['hsts=on', 'strict-transport-security', 'max-age=31536000; includeSubDomains'],
    ['xfo=deny', 'x-frame-options', 'DENY'],
    ['xfo=sameorigin', 'x-frame-options', 'SAMEORIGIN'],
    ['nosniff=on', 'x-content-type-options', 'nosniff'],
  ])('%s zet alleen %s', async (query, header, value) => {
    expect(await securityHeaders(`/headers?${query}`)).toEqual({ [header]: value });
  });

  test.each(['csp=streng', 'nosnif=on', 'xfo=deny&xfo=none'])('weigert %s', async (query) => {
    expect((await get(`/headers?${query}`)).statusCode).toBe(400);
  });
});

describe('GET /redirect', () => {
  test.each([
    ['/pages/label.html', 'http://localhost/pages/label.html'],
    ['http://127.0.0.1/', 'http://127.0.0.1/'],
    ['http://169.254.169.254/latest/meta-data/', 'http://169.254.169.254/latest/meta-data/'],
  ])('stuurt door naar %s', async (to, location) => {
    const response = await get(`/redirect?to=${encodeURIComponent(to)}`);

    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe(location);
  });

  test.each(['', '?to=', '?to=javascript:alert(1)', '?to=file:///etc/passwd'])(
    'weigert /redirect%s',
    async (query) => {
      expect((await get(`/redirect${query}`)).statusCode).toBe(400);
    },
  );
});

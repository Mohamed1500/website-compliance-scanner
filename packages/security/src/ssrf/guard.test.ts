import type { LookupAddress } from 'node:dns';
import { isIP } from 'node:net';
import { expect, test } from 'vitest';
import { isPublicAddress } from './address.ts';
import { assertScannableUrl, testsiteFromEnv } from './guard.ts';
import { FAKE_DNS, SSRF_TESTREEKS } from './testreeks.ts';

const resolve = async (host: string): Promise<LookupAddress[]> =>
  (FAKE_DNS[host] ?? []).map((address) => ({ address, family: isIP(address) }));

test.each(SSRF_TESTREEKS)('weigert %s (%s)', async (url, reason) => {
  await expect(assertScannableUrl(url, { resolve })).rejects.toMatchObject({ reason });
});

test.each([
  'http://publiek.test/',
  'https://publiek.test/pad?q=1',
  'https://publiek.test:443/',
  'http://93.184.215.14/',
  'https://[2606:4700:4700::1111]/',
])('laat %s toe', async (url) => {
  await expect(assertScannableUrl(url, { resolve })).resolves.toBeInstanceOf(URL);
});

test.each([
  ['172.15.255.255', true],
  ['172.32.0.0', true],
  ['100.63.255.255', true],
  ['100.128.0.0', true],
  ['172.16.0.0', false],
  ['100.127.255.255', false],
  ['fe80::1%eth0', false],
  ['geen-ip', false],
])('grensgeval %s is publiek: %s', (address, expected) => {
  expect(isPublicAddress(address)).toBe(expected);
});

test('de uitzondering geldt alleen voor exact dit adres en deze poort', async () => {
  const options = { resolve, allowedTestsite: '127.0.0.1:4000' };
  await expect(assertScannableUrl('http://127.0.0.1:4000/', options)).resolves.toBeInstanceOf(URL);
  for (const url of [
    'http://127.0.0.1/',
    'http://127.0.0.1:4001/',
    'http://localhost:4000/',
    'http://127.0.0.2:4000/',
  ]) {
    await expect(assertScannableUrl(url, options)).rejects.toThrow();
  }
});

test('SSRF_ALLOW_TESTSITE wordt streng gelezen', () => {
  expect(testsiteFromEnv({})).toBeNull();
  expect(testsiteFromEnv({ SSRF_ALLOW_TESTSITE: '127.0.0.1:4000' })).toBe('127.0.0.1:4000');
  expect(() =>
    testsiteFromEnv({ SSRF_ALLOW_TESTSITE: '127.0.0.1:4000', NODE_ENV: 'production' }),
  ).toThrow('productie');
  expect(() => testsiteFromEnv({ SSRF_ALLOW_TESTSITE: '10.0.0.1:80' })).toThrow('vorm');
});

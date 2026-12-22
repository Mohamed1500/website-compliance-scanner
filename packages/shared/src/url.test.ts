import { expect, test } from 'vitest';
import { InvalidUrlError, normalizeUrl } from './index.ts';

test.each([
  ['https://Example.COM', 'https://example.com/'],
  ['example.com', 'https://example.com/'],
  ['  https://example.com/  ', 'https://example.com/'],
  ['https://example.com:443/a', 'https://example.com/a'],
  ['http://example.com:80/a', 'http://example.com/a'],
  ['https://example.com/a/', 'https://example.com/a'],
  ['https://example.com//', 'https://example.com/'],
  ['https://example.com/a#contact', 'https://example.com/a'],
  ['https://example.com/a?', 'https://example.com/a'],
  ['https://example.com/a/?b=2&a=1', 'https://example.com/a?b=2&a=1'],
  ['https://example.com/x/../a', 'https://example.com/a'],
  ['https://example.com/Pad', 'https://example.com/Pad'],
  ['https://bücher.example/', 'https://xn--bcher-kva.example/'],
  ['localhost:4000/pages/label', 'https://localhost:4000/pages/label'],
])('%s wordt %s', (input, expected) => {
  expect(normalizeUrl(input)).toBe(expected);
  expect(normalizeUrl(expected)).toBe(expected);
});

test.each([
  ['http://example.com/', 'https://example.com/'],
  ['https://www.example.com/', 'https://example.com/'],
  ['https://example.com/a?x=1', 'https://example.com/a?x=2'],
])('%s en %s blijven verschillende targets', (a, b) => {
  expect(normalizeUrl(a)).not.toBe(normalizeUrl(b));
});

test.each([
  ['', 'invalid'],
  ['geen url', 'invalid'],
  ['javascript:alert(1)', 'invalid'],
  ['ftp://example.com/', 'protocol'],
  ['file:///etc/passwd', 'protocol'],
  ['https://user:geheim@example.com/', 'credentials'],
  [`https://example.com/${'a'.repeat(2048)}`, 'too-long'],
  // Te lang als ingave, ook al zou het resultaat zonder fragment kort zijn
  [`https://example.com/#${'a'.repeat(2048)}`, 'too-long'],
  // Kort genoeg als ingave, te lang na omzetting naar %C3%A9
  [`https://example.com/${'é'.repeat(1000)}`, 'too-long'],
])('weigert %s', (input, reason) => {
  expect(() => normalizeUrl(input)).toThrow(InvalidUrlError);
  expect(() => normalizeUrl(input)).toThrow(expect.objectContaining({ reason }));
});

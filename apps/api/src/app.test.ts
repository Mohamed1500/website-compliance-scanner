import { afterEach, expect, test } from 'vitest';
import { buildApp } from './app.ts';

const app = buildApp();
afterEach(() => app.close());

test('GET /health antwoordt met status ok', async () => {
  const response = await app.inject({ method: 'GET', url: '/health' });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: 'ok' });
});

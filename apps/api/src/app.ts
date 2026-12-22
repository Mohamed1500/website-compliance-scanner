import Fastify, { type FastifyInstance } from 'fastify';

/** Bouwt de API zonder te luisteren, zodat tests geen poort nodig hebben. */
export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.get('/health', async () => ({ status: 'ok' }));

  return app;
}

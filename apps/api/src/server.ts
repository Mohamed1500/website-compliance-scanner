import { buildApp } from './app.ts';

const app = buildApp();
const port = Number(process.env.API_PORT ?? 3000);

try {
  await app.listen({ host: '127.0.0.1', port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

import { buildTestsite } from './testsite.ts';

const app = buildTestsite();

try {
  // Alleen bereikbaar op deze pc: de testsite bevat bewust fouten en een open redirect.
  await app.listen({ host: '127.0.0.1', port: 4000 });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

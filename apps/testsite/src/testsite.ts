import { readdirSync, readFileSync } from 'node:fs';
import Fastify, { type FastifyInstance } from 'fastify';

const PAGES_DIR = new URL('../pages/', import.meta.url);
const HTML = 'text/html; charset=utf-8';

interface HeaderOption {
  header: string;
  /** Toegelaten waarden van de parameter, met de headerwaarde die erbij hoort. `null` is geen header. */
  values: Record<string, string | null>;
  fallback: string;
}

/**
 * De CSP's bevatten bewust geen `frame-ancestors`: dat telt ook als bescherming tegen clickjacking,
 * en dan zou `csp` het resultaat van `xfo` beïnvloeden.
 */
const HEADER_OPTIONS: Record<string, HeaderOption> = {
  csp: {
    header: 'content-security-policy',
    values: {
      strict: "default-src 'self'; object-src 'none'; base-uri 'none'",
      unsafe: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      none: null,
    },
    fallback: 'none',
  },
  hsts: {
    header: 'strict-transport-security',
    values: { on: 'max-age=31536000; includeSubDomains', off: null },
    fallback: 'off',
  },
  xfo: {
    header: 'x-frame-options',
    values: { deny: 'DENY', sameorigin: 'SAMEORIGIN', none: null },
    fallback: 'none',
  },
  nosniff: {
    header: 'x-content-type-options',
    values: { on: 'nosniff', off: null },
    fallback: 'off',
  },
};

const headersQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: Object.fromEntries(
    Object.entries(HEADER_OPTIONS).map(([param, { values, fallback }]) => [
      param,
      { type: 'string', enum: Object.keys(values), default: fallback },
    ]),
  ),
};

const redirectQuerySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['to'],
  properties: { to: { type: 'string', minLength: 1 } },
};

const HEADERS_PAGE = `<!DOCTYPE html>
<html lang="nl">
  <head>
    <meta charset="utf-8" />
    <title>Testpagina headers</title>
  </head>
  <body></body>
</html>
`;

/** Bouwt de testsite zonder te luisteren, zodat tests geen poort nodig hebben. */
export function buildTestsite(): FastifyInstance {
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'test',
    // Standaard verwijdert Fastify onbekende parameters stil. Hier geeft een typfout een 400.
    ajv: { customOptions: { removeAdditional: false } },
  });

  // Alleen bestanden uit deze lijst worden gelezen, dus `../` in de naam werkt niet.
  const pages = new Set(readdirSync(PAGES_DIR).filter((file) => file.endsWith('.html')));

  app.get<{ Params: { name: string } }>('/pages/:name', async (request, reply) => {
    const { name } = request.params;
    if (!pages.has(name)) return reply.callNotFound();
    // Telkens opnieuw lezen: een aangepaste pagina is zichtbaar zonder herstart.
    return reply.type(HTML).send(readFileSync(new URL(name, PAGES_DIR), 'utf8'));
  });

  app.get<{ Querystring: Record<string, string> }>(
    '/headers',
    { schema: { querystring: headersQuerySchema } },
    async (request, reply) => {
      for (const [param, { header, values, fallback }] of Object.entries(HEADER_OPTIONS)) {
        const value = values[request.query[param] ?? fallback];
        if (value) reply.header(header, value);
      }
      return reply.type(HTML).send(HEADERS_PAGE);
    },
  );

  // Bewust een open redirect, om te testen of de scanner een omleiding naar een intern adres blokkeert.
  app.get<{ Querystring: { to: string } }>(
    '/redirect',
    { schema: { querystring: redirectQuerySchema } },
    async (request, reply) => {
      const target = URL.parse(request.query.to, `http://${request.host}`);
      if (target?.protocol !== 'http:' && target?.protocol !== 'https:') {
        return reply.code(400).send({ error: '`to` moet een pad of een http(s)-URL zijn' });
      }
      return reply.redirect(target.href, 302);
    },
  );

  return app;
}

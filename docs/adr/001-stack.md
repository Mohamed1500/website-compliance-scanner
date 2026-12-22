# ADR 001: tech stack

- **Datum:** 22 december 2026
- **Voorstel van:** Mohamed
- **Status:** voorstel, nog te bevestigen in de review van de eerste pull request

## Context

We bouwen met drie personen aan een scanner, een vergelijkingsalgoritme, een API en een frontend. Al die onderdelen werken met dezelfde gegevens: findings. Playwright en axe-core liggen vast in ons projectvoorstel.

## Beslissing

| Onderdeel      | Keuze                                                              |
| -------------- | ------------------------------------------------------------------ |
| Taal           | TypeScript voor alles                                              |
| Runtime        | Node.js 24                                                         |
| Database       | PostgreSQL 18 in Docker, met Drizzle (toe te voegen bij kaart #10) |
| API            | Fastify                                                            |
| Frontend       | React met Vite                                                     |
| Tests          | Vitest                                                             |
| Lint en opmaak | Biome                                                              |
| Structuur      | Monorepo met pnpm workspaces                                       |
| CI             | GitHub Actions                                                     |

## Waarom

- **Eén taal en gedeelde types.** Playwright en axe-core zijn JavaScript-tools. Met TypeScript gebruiken scanner, matching, API en frontend hetzelfde `Finding`-type. Verandert dat type, dan toont de typecheck waar code niet meer klopt.
- **Node.js 24.** Versie 20 krijgt sinds april 2026 geen updates meer. Versie 24 wordt ondersteund tot april 2028.
- **PostgreSQL.** Een doel heeft scans, een scan heeft findings en een vergelijking koppelt findings. Dat zijn vaste relaties. Kenmerken die per element verschillen, kunnen in een JSONB-kolom.
- **Biome.** Eén tool voor lint en opmaak. typescript-eslint ondersteunt onze versie van TypeScript (7) nog niet.
- **Monorepo.** Elke map heeft een eigenaar, dus we werken minder vaak in dezelfde bestanden.

## Alternatieven

- **Python:** Playwright bestaat ook voor Python, maar dan onderhouden we twee talen en dubbele types.
- **MongoDB:** flexibel, maar de relaties tussen scans en findings moeten we dan zelf bewaken.
- **SQLite:** eenvoudiger te starten, maar minder geschikt als er meerdere scans tegelijk schrijven.

## Gevolgen

- Iedereen installeert Node.js 24, pnpm en Docker.
- Node voert onze TypeScript rechtstreeks uit, zonder buildstap voor de API. Daarom gebruiken we geen `enum` of `namespace`, en staat `.ts` in de imports.

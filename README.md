# Website Compliance Scanner

Final Work van Adam Jaidi, Ilyas Fariss en Mohamed Machmache (Erasmushogeschool Brussel, Toegepaste Informatica).

De app scant één URL op vijf toegankelijkheidsregels en vijf securitychecks, bewaart het resultaat en toont bij een volgende scan welke problemen nieuw, opgelost of nog aanwezig zijn.

## Snel proberen

Hiervoor heb je alleen Node.js en pnpm nodig, geen Docker.

```
pnpm install
pnpm demo
```

`pnpm demo` toont hoe ons algoritme twee versies van een pagina vergelijkt. Zelf een pagina scannen, wijzigen en vergelijken doe je met `pnpm scan` en `pnpm compare`: zie [de demo stap voor stap](docs/scans-vergelijken.md#demo-stap-voor-stap).

## Nodig voor de volledige app

- [Node.js 24](https://nodejs.org/en/download)
- pnpm: `npm install -g pnpm`
- Docker Desktop, en die moet draaien
- Chromium voor de scanner, na `pnpm install`: `pnpm --filter @wcs/engine exec playwright install chromium`

## Lokaal starten

Kopieer eerst `.env.example` naar `.env` en vul de drie `POSTGRES_`-waarden in. Kies zelf een wachtwoord, het geldt alleen op je eigen pc. Daarna, in de map van het project:

```
pnpm install
docker compose up -d --wait
pnpm dev
```

- Frontend: http://localhost:5173
- API: http://localhost:3000/health
- Testsite: http://localhost:4000/pages/label.html (zie [apps/testsite](apps/testsite/README.md))

## Structuur

| Map                   | Inhoud                                                             | Eigenaar         |
| --------------------- | ------------------------------------------------------------------ | ---------------- |
| `packages/shared`     | Gedeelde types, zoals `Finding`                                    | Adam             |
| `packages/engine`     | Playwright en axe-core                                             | Ilyas            |
| `packages/security`   | SSRF-beveiliging en headerparser (Mohamed), formuliercheck (Ilyas) | Mohamed en Ilyas |
| `packages/matching`   | Vergelijken van twee scans                                         | Adam             |
| `packages/evaluation` | Metingen van detectie en matching                                  | Adam en Ilyas    |
| `apps/cli`            | `pnpm scan` en `pnpm compare`                                      | Adam             |
| `apps/api`            | Fastify-API                                                        | Mohamed          |
| `apps/web`            | React-frontend                                                     | Mohamed          |
| `apps/testsite`       | Testsite met ground truth                                          | Ilyas            |
| `docs`                | Ontwerpkeuzes en resultaten                                        | Iedereen         |

## Afspraken

- Niemand pusht rechtstreeks naar `main`.
- Eén Trello-kaart is één branch en één pull request. Branchnaam: `feat/<kaartnummer>-<korte-naam>`.
- Elke pull request krijgt een review van een teamgenoot, en de CI moet groen zijn.
- Draai `pnpm check` voor je pusht. `pnpm format` zet de opmaak goed.
- Wachtwoorden en API-keys staan alleen in `.env`, nooit in de repo.

## Beveiliging tegen SSRF

De scanner opent URL's die een gebruiker ingeeft. Daarom weigeren we adressen in interne netwerken, zoals `localhost`: vóór de scan met `assertScannableUrl`, en tijdens de scan met een eigen proxy die elke verbinding opnieuw controleert. Open in de scanner nooit een browser zonder die proxy. Uitleg en voorbeeldcode staan in [docs/ssrf.md](docs/ssrf.md).

Wil je lokaal onze eigen testsite scannen, zet dan `SSRF_ALLOW_TESTSITE` in `.env`, bijvoorbeeld op `127.0.0.1:4000`. In productie moet die leeg blijven.

## Zichtbaarheid van de repo

De repo is publiek (beslist op 22 december 2026). Zo kunnen we branch protection gratis gebruiken.

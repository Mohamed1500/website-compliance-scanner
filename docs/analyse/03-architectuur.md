# 3. Architectuur

Dit hoofdstuk toont hoe het systeem in elkaar zit en wat er gebeurt tijdens een scan. We volgen de eerste twee niveaus van het C4-model [1]: eerst het systeem als één blok, daarna de delen erin. Stand: 24 december 2026.

De schema's tonen het ontwerp van de volledige MVP. Wat daarvan al werkt, staat onder "Wat bestaat al?".

## Het systeem en zijn omgeving

```mermaid
flowchart LR
    gebruiker["Webontwikkelaar"]
    systeem["Website Compliance Scanner"]
    doel["Doelwebsite"]
    gebruiker -->|"geeft een URL in en leest het resultaat"| systeem
    systeem -->|"opent de pagina"| doel
```

De doelwebsite staat buiten ons systeem. Wij beheren ze niet en vertrouwen ze dus niet. Alles wat ervan terugkomt, zoals HTML, headers en redirects, behandelen we als onveilig. [Hoofdstuk 4](04-security-en-privacy.md) werkt dat uit.

## De delen van het systeem

```mermaid
flowchart LR
    gebruiker["Webontwikkelaar"] --> web["apps/web<br/>webapp in React"]
    web -->|"HTTP met JSON"| api
    subgraph api["apps/api: server met Fastify"]
        engine["packages/engine<br/>scant pagina en formulieren"]
        security["packages/security<br/>SSRF en headers"]
        matching["packages/matching<br/>vergelijkt twee scans"]
        proxy["SSRF-proxy<br/>uit packages/security"]
    end
    api -->|"SQL"| db[("PostgreSQL")]
    engine -->|"bestuurt"| browser["Chromium<br/>via Playwright"]
    browser -->|"al het verkeer"| proxy
    proxy -->|"alleen publieke adressen"| doel["Doelwebsite"]
```

| Deel                | Taak                                                         | Draait apart?           |
| ------------------- | ------------------------------------------------------------ | ----------------------- |
| `apps/web`          | URL ingeven, resultaten en vergelijking tonen                | Ja, in de browser       |
| `apps/api`          | Aanvragen controleren, scans starten, bewaren en vergelijken | Ja, op de server        |
| PostgreSQL          | Scans, findings en vergelijkingen bewaren                    | Ja, in Docker           |
| Chromium            | De doelpagina laden zoals een echte browser                  | Ja, gestart per scan    |
| `packages/engine`   | Chromium besturen, axe-core en de formuliercheck uitvoeren   | Nee, code binnen de API |
| `packages/security` | SSRF-controle en headerparser                                | Nee, code binnen de API |
| `packages/matching` | Findings van twee scans koppelen                             | Nee, code binnen de API |

Deze delen staan niet in het schema:

- `packages/shared` bevat het finding-contract. Alle delen gebruiken die types.
- `packages/evaluation` is ons meetprogramma ([hoofdstuk 5](05-onderzoek-en-evaluatie.md)). Het doet niet mee in een scan. Ook `apps/testsite` en `apps/cli` staan er niet in: de testsite is voor tests en de demo, en met `apps/cli` tonen we het prototype in de terminal.

### Waarom deze verdeling?

- **De webapp praat alleen met de API.** Code in de browser is voor iedereen leesbaar, dus daar mag geen databasewachtwoord staan. De API controleert ook elke aanvraag.
- **Eén server in plaats van een server per onderdeel.** Dat is eenvoudiger te starten en te testen, en onze schaal vraagt niet meer. Het nadeel: een zware scan belast ook de API. Daarom krijgt elke scan limieten.
- **Aparte packages binnen die server.** Elk package heeft één taak en één eigenaar. We kunnen de matching testen zonder browser en de SSRF-controle zonder database.
- **Alle verkeer van Chromium gaat door de proxy.** Alleen de ingegeven URL controleren volstaat niet: een pagina kan doorverwijzen of zelf andere adressen laden.

## Een scan van begin tot eind

```mermaid
sequenceDiagram
    actor G as Webontwikkelaar
    participant W as Webapp
    participant A as API
    participant S as Security
    participant E as Engine
    participant D as Doelwebsite
    participant DB as PostgreSQL

    G->>W: geeft een URL in
    W->>A: POST /scans
    A->>S: is deze URL toegelaten?
    alt URL geweigerd
        S-->>A: nee
        A-->>W: foutmelding, er start geen scan
    else URL toegelaten
        S-->>A: ja
        A->>DB: bewaar scan als "queued"
        A-->>W: scan-id
        A->>DB: zet scan op "running"
        A->>E: scan deze URL
        E->>S: start de SSRF-proxy
        E->>D: laad de pagina, via de proxy
        D-->>E: HTML en headers, via de proxy
        E->>E: axe-core: 5 toegankelijkheidsregels, en formuliercheck
        E->>S: headerparser
        S-->>E: findings
        E-->>A: alle findings
        A->>DB: bewaar findings, zet scan op "succeeded"
        W->>A: GET /scans/:id
        A-->>W: status en findings
    end
```

1. **De API antwoordt meteen met een scan-id.** Een scan kan tot 60 seconden duren. De webapp vraagt daarna zelf de status op, zodat de gebruiker niet naar een vastgelopen pagina kijkt.
2. **De URL wordt twee keer gecontroleerd:** vóór de scan door de API, en tijdens de scan door de proxy bij elke verbinding.
3. **Alle controles leveren hetzelfde op: een `Finding`.** Daardoor hoeven de database, de matching en de webapp niet te weten welke controle het probleem vond.
4. **Mislukt een stap, dan wordt de scan `failed` met een foutcode,** bijvoorbeeld `timeout` of `blocked`. De gebruiker ziet dan nooit "geen problemen gevonden".

### Vergelijken met een vorige scan

```mermaid
sequenceDiagram
    participant W as Webapp
    participant A as API
    participant DB as PostgreSQL
    participant M as Matching

    W->>A: GET /targets/:id/compare?from=&to=
    A->>DB: haal de findings van beide scans op
    DB-->>A: oude en nieuwe findings
    A->>M: vergelijk ze
    M-->>A: nieuw, opgelost of nog aanwezig
    A->>DB: bewaar de vergelijking
    A-->>W: resultaat voor de tabel
```

De vergelijking is een aparte stap, zodat de gebruiker zelf kiest met welke vroegere scan hij vergelijkt. Alleen geslaagde scans doen mee. Anders zou een mislukte scan alle problemen als "opgelost" tonen.

## Gegevens

Een URL (`targets`) heeft scans, een scan heeft findings, en een vergelijking koppelt findings van twee scans. Het volledige schema staat in [datamodel.md](../datamodel.md).

## Ontwerpkeuzes

| Keuze                                                       | Belangrijkste reden                                                            | Uitleg                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------- |
| TypeScript voor alles, PostgreSQL, één repo                 | Alle delen gebruiken hetzelfde `Finding`-type                                  | [ADR 001](../adr/001-stack.md)            |
| Eén vast finding-contract                                   | Drie personen kunnen tegelijk bouwen aan delen die op elkaar aansluiten        | [ADR 002](../adr/002-finding-contract.md) |
| Eigen matching met meerdere kenmerken en een score per paar | Een kleine wijziging in de HTML maakt van een oud probleem geen nieuw probleem | [ADR 003](../adr/003-matching.md)         |

## Wat bestaat al?

| Deel                                 | Stand op 24 december 2026                                 | Kaart         |
| ------------------------------------ | --------------------------------------------------------- | ------------- |
| Finding-contract, matching en meting | Klaar                                                     | #2, #15 – #18 |
| Testsite                             | Klaar                                                     | #4, #12       |
| SSRF-controle en proxy               | Klaar                                                     | #3            |
| Scanner en axe-core                  | Klaar, zie [scanner.md](../scanner.md)                    | #6, #7        |
| Scans bewaren en vergelijken         | Klaar in de terminal, met `apps/cli`                      | #30           |
| Formuliercheck                       | Klaar, zie [scanner.md](../scanner.md)                    | #9            |
| Headerparser                         | Ontworpen                                                 | #8            |
| Database en API                      | Datamodel en routes ontworpen, de API heeft enkel /health | #10, #11      |
| Webapp                               | Startpagina die toont of de API bereikbaar is             | #14           |

Voor het prototype van januari bewaren we scans in JSON-bestanden (#30). De database volgt later. Dat kan omdat de matching alleen findings krijgt en niet weet waar die vandaan komen.

## Link met de learning outcomes

- **#ontwikkelingsmodellen:** context-, container- en sequentieschema, elk voor een andere vraag.
- **#integratie:** één contract verbindt scanner, security, matching, database en webapp.
- **#methodologie:** keuzes staan met reden en alternatieven in ADR's.

## Bronnen

1. Simon Brown. [The C4 model for visualising software architecture](https://c4model.com/).

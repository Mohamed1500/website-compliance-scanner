# Datamodel

De types staan in `packages/shared/src/`. Dit document toont hoe we ze opslaan en hoe je een finding invult. De keuzes erachter staan in [ADR 002](adr/002-finding-contract.md).

## ERD

```mermaid
erDiagram
    targets ||--o{ scans : heeft
    scans ||--o{ findings : bevat
    scans ||--o{ comparisons : "is oude scan van"
    scans ||--o{ comparisons : "is nieuwe scan van"
    comparisons ||--o{ finding_matches : levert
    findings |o--o{ finding_matches : "oude finding"
    findings |o--o{ finding_matches : "nieuwe finding"

    targets {
        uuid id PK
        text url UK "genormaliseerd"
        timestamptz created_at
    }
    scans {
        uuid id PK
        uuid target_id FK
        text status "queued, running, succeeded, failed"
        text error_code "enkel bij failed"
        text requested_url
        text final_url "na redirects"
        int http_status
        text axe_version
        timestamptz created_at
        timestamptz finished_at
    }
    findings {
        uuid id PK
        uuid scan_id FK
        text rule_id
        text outcome "violation, incomplete"
        text severity
        text message
        jsonb details
        text selector "null bij paginabreed"
        text dom_path "null bij paginabreed"
        jsonb signature "null bij paginabreed"
        text html_snippet "null bij paginabreed"
    }
    comparisons {
        uuid id PK
        uuid target_id FK
        uuid old_scan_id FK
        uuid new_scan_id FK
        text algorithm "baseline, multi-signal"
        jsonb config "gewichten en drempel"
        timestamptz created_at
    }
    finding_matches {
        uuid id PK
        uuid comparison_id FK
        uuid old_finding_id FK "null bij nieuw"
        uuid new_finding_id FK "null bij opgelost"
        text status "nieuw, opgelost, nogAanwezig"
        real score "enkel bij nogAanwezig"
    }
```

## Regels die de database moet afdwingen

Mohamed bouwt deze regels in kaart #10.

**Targets en scans**

- `targets.url` is uniek.
- Verwijder je een target, dan verdwijnen de scans, findings, comparisons en finding_matches mee (cascade).
- Er is een index op `scans (target_id, created_at)` en op `findings (scan_id)`.
- `scans.error_code` is ingevuld als en alleen als `status = 'failed'`.

**Findings**

- `selector`, `dom_path`, `signature` en `html_snippet` zijn alle vier null of alle vier ingevuld.
- Een paginabrede regel komt hoogstens één keer per scan voor: unieke index op `findings (scan_id, rule_id) where selector is null`.

**Comparisons**

- De oude en de nieuwe scan zijn verschillend.
- Ze horen bij hetzelfde target. Dat gebeurt met samengestelde foreign keys `(old_scan_id, target_id)` en `(new_scan_id, target_id)` naar `scans (id, target_id)`. Daarvoor is ook `unique (id, target_id)` op `scans` nodig.
- Een vergelijking is uniek per `(old_scan_id, new_scan_id, algorithm, config)`.

**Finding_matches**

- `(comparison_id, old_finding_id)` en `(comparison_id, new_finding_id)` zijn uniek. Zo is elke koppeling 1-op-1.
- De status bepaalt welke velden ingevuld zijn:

| Status        | Oude finding | Nieuwe finding | Score       |
| ------------- | ------------ | -------------- | ----------- |
| `nieuw`       | null         | ingevuld       | null        |
| `opgelost`    | ingevuld     | null           | null        |
| `nogAanwezig` | ingevuld     | ingevuld       | van 0 tot 1 |

### Wat de API zelf controleert

Dit staat niet in de database:

- Beide scans van een vergelijking zijn `succeeded`.
- Elke finding in `finding_matches` hoort bij de juiste scan: de oude finding bij de oude scan, de nieuwe finding bij de nieuwe scan.

## Hoe vul je een finding in?

Voor Ilyas en Mohamed.

**Welke findings maak je?**

- `document-title` is paginabreed. axe-core geeft daar wel een element (`html`) terug, maar wij zetten `element: null`.
- Meerdere problemen met één header worden één finding met een lijst in `details.problems`. Voorbeeld: `unsafe-inline` en `unsafe-eval` in de CSP.
- `form-http-action`: één finding per element met het foute attribuut. Bij `action` is dat het `<form>`, bij `formaction` de knop. Zonder `action` is het ook het `<form>`. `details.target` is het adres, zonder query en fragment. Zo staat het ook in `apps/testsite/expected.json` van Ilyas.

**Het element**

- `selector` komt uit `node.target` van axe-core, `domPath` uit `node.ancestry` (optie `ancestry: true`). Delen in een iframe of shadow DOM verbind je met `>>>`, met een spatie ervoor en erna.
- `classes` sorteer en ontdubbel je.
- Van URL's in attributen laat je query en fragment weg.
- `id` lees je met `getAttribute('id')`, niet met `element.id`. Bevat een formulier een veld met `name="id"`, dan geeft `element.id` dat veld. Hetzelfde geldt voor `form.action`.
- `text` is `textContent`, met witruimte samengevoegd en afgekapt op 200 tekens.
- `htmlSnippet` kapt de scanner af op 500 tekens. Het team moet die grens nog bevestigen ([hoofdstuk 4](analyse/04-security-en-privacy.md)).

**axe-core instellen**

Gebruik in `@axe-core/playwright` één `.options({ runOnly: [...], ancestry: true })`. Roep je `.withRules()` aan en daarna `.options()`, dan verdwijnt de filter op onze vijf regels.

**Tonen in de frontend**

Toon `htmlSnippet` en `text` altijd als tekst, nooit via `dangerouslySetInnerHTML`: de HTML komt van een vreemde site.

## URL-normalisatie

`normalizeUrl` maakt van een ingegeven URL de vaste sleutel van een target (`targets.url`).

| Regel                                          | Ingave                           | Resultaat                        |
| ---------------------------------------------- | -------------------------------- | -------------------------------- |
| Spaties vooraan en achteraan weg               | `"  https://example.com/  "`     | `https://example.com/`           |
| Zonder protocol wordt het `https://`           | `example.com`                    | `https://example.com/`           |
| Hostnaam in kleine letters                     | `https://Example.COM`            | `https://example.com/`           |
| Speciale tekens in de hostnaam worden punycode | `https://bücher.example/`        | `https://xn--bcher-kva.example/` |
| Standaardpoort weg                             | `https://example.com:443/a`      | `https://example.com/a`          |
| `.` en `..` in het pad uitgewerkt              | `https://example.com/x/../a`     | `https://example.com/a`          |
| Slash achteraan het pad weg                    | `https://example.com/a/`         | `https://example.com/a`          |
| Fragment weg                                   | `https://example.com/a#contact`  | `https://example.com/a`          |
| Lege query weg                                 | `https://example.com/a?`         | `https://example.com/a`          |
| Query blijft, in dezelfde volgorde             | `https://example.com/a/?b=2&a=1` | `https://example.com/a?b=2&a=1`  |
| Hoofdletters in het pad blijven                | `https://example.com/Pad`        | `https://example.com/Pad`        |

Deze ingaven geven een `InvalidUrlError`:

| Reden         | Wanneer                                    | Voorbeeld                          |
| ------------- | ------------------------------------------ | ---------------------------------- |
| `invalid`     | Geen geldige URL                           | `geen url`                         |
| `protocol`    | Ander protocol dan http of https           | `ftp://example.com/`               |
| `credentials` | Gebruikersnaam of wachtwoord in de URL     | `https://user:geheim@example.com/` |
| `too-long`    | Ingave of resultaat langer dan 2048 tekens | een pad van 2048 tekens            |

Let op:

- http en https, met en zonder `www`, en verschillende queries blijven aparte targets.
- We openen de ingegeven URL (`scans.requested_url`), niet de genormaliseerde.
- Dit is geen SSRF-controle: lokale en private adressen komen er gewoon door. De SSRF-controle is kaart #3.

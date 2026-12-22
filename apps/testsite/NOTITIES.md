# Testpagina's (Trello #12)

Zeven HTML-pagina's met samen 20 bewuste fouten. `expected.json` zegt per pagina welke elementen gemeld moeten worden. Alles wat er niet in staat, mag niet gemeld worden.

**Verbeter de fouten op deze pagina's niet.** Daarom staan de a11y-regels van Biome uit voor `apps/testsite/pages` (zie `biome.json`).

## Afspraken

- Id's met `-fout-` zijn fout, id's met `-ok-` zijn juist.
- `selector` is `#` plus het id. Bij `document-title` is hij `null`, omdat die fout over de hele pagina gaat. axe geeft daar zelf `html`.
- `form-http-action` is onze eigen regel (kaart #9). De selector wijst naar het element met het foute attribuut: het formulier bij `action`, de knop bij `formaction`. Regelnaam en verwijzing zijn een voorstel, nog af te stemmen met Mohamed.
- Alleen `forms-http.html` bevat formulieren. Een formulier zonder `action` verstuurt naar de eigen pagina, en die staat op de testserver op `http://`.

## Controle van 22 december 2026

Automatisch gecontroleerd in Chromium met axe-core 4.14.1, beperkt tot onze vijf regels. De formulieren zijn gecontroleerd met een eigen eenvoudige check, want axe heeft daar geen regel voor.

| Pagina                        | Verwacht | Gevonden |
| ----------------------------- | -------- | -------- |
| `color-contrast.html`         | 5        | 5        |
| `image-alt.html`              | 3        | 3        |
| `label.html`                  | 4        | 4        |
| `button-name.html`            | 3        | 3        |
| `document-title-missing.html` | 1        | 1        |
| `document-title-empty.html`   | 1        | 1        |
| `forms-http.html`             | 3        | 3        |

Elke gevonden fout is ook de verwachte fout (zelfde regel en element). Er waren geen extra meldingen en geen onbesliste resultaten.

## Grenzen van axe

- axe kapt contrast af: `#777777` op wit is 4,48:1, axe toont 4,47.
- Tekst op een verloop of achtergrondafbeelding komt bij `incomplete`, niet bij `violations`. Zulke gevallen staan hier niet in.
- De regel `label` keurt een veld met alleen een placeholder goed. Dat geval staat hier niet in.

## Nacontrole met de volledige regelset

Op 22 december 2026 draaide axe-core 4.14.1 op elke pagina met alle 90 standaardregels, inclusief de best practices. Dat gebeurde via een script in Chromium 159, op 1280 en op 390 pixels breed.

| Pagina                        | Gemeld                  | Afwijking                            |
| ----------------------------- | ----------------------- | ------------------------------------ |
| `color-contrast.html`         | 5 keer `color-contrast` | geen                                 |
| `image-alt.html`              | 3 keer `image-alt`      | geen                                 |
| `label.html`                  | 4 keer `label`          | geen                                 |
| `button-name.html`            | 3 keer `button-name`    | geen                                 |
| `document-title-missing.html` | 1 keer `document-title` | geen                                 |
| `document-title-empty.html`   | 1 keer `document-title` | geen                                 |
| `forms-http.html`             | niets                   | geen, axe heeft hier geen regel voor |

De gemelde elementen zijn precies die uit `expected.json`. Andere regels meldden niets en er waren geen onbesliste resultaten.

**Niet gedaan:** de pagina's zijn niet geopend met de browserextensie axe DevTools. Die gebruikt ook axe-core, maar kan een andere versie of andere instellingen hebben.

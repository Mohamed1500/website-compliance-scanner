# Scanner

Trello #6, #7 en #9. Code: `packages/engine/src`.

De scanner opent één URL in een onzichtbare browser en geeft de geladen pagina door aan de controles. De vijf WCAG-regels (#7) en de formuliercheck (#9) zitten er al in. De headers (#8) volgen.

## Wat gebeurt er bij een scan?

1. `assertScannableUrl` controleert de URL (zie [ssrf.md](ssrf.md)).
2. Er start een nieuwe SSRF-proxy en een nieuwe Chromium. Al het verkeer gaat door die proxy.
3. De pagina laadt. We wachten op `load` en daarna nog 500 ms, zodat een redirect vanuit JavaScript ook meetelt.
4. We kijken of het echt een HTML-pagina is, zonder foutstatus.
5. De controles draaien op die pagina.
6. Browser en proxy sluiten altijd, ook na een fout.

## Gebruik

```ts
const result = await scanPage(
  url,
  async ({ page, response }) => {
    // page: voor axe-core (#7) en formulieren (#9). response: voor de headers (#8)
    return findings;
  },
  { allowedTestsite },
);

if (result.ok)
  result.value; // wat de controles teruggaven
else result.errorCode; // waarom de scan mislukte
```

`scanPage` gooit nooit een fout. Zo kan een mislukte scan de API niet stoppen, en kan niemand hem verwarren met "geen problemen gevonden".

## De vijf WCAG-regels

`checkAccessibility(page)` voert axe-core uit met alleen `color-contrast`, `image-alt`, `label`, `button-name` en `document-title`. Elke fout wordt een `Finding`, zoals afgesproken in [datamodel.md](datamodel.md).

- **Zeker en onzeker blijven apart.** Tekst op een kleurverloop kan axe-core niet beoordelen. Dat wordt `incomplete` en telt niet als fout.
- **Fouten in een iframe of shadow DOM tellen mee.** Het pad toont dat met `>>>`.
- **We bewaren weinig.** Tekst stopt na 200 tekens, het HTML-fragment na 500. Die 500 is een voorstel uit [hoofdstuk 4](analyse/04-security-en-privacy.md).
- **Verdwijnt een element tijdens de scan, dan mislukt de scan.** Een half resultaat zou fouten verbergen.

De test vergelijkt het resultaat op alle pagina's van de testsite met `expected.json`.

## De formuliercheck

`checkForms(page)` meldt elk formulier dat gegevens via `http://` verstuurt. Iemand op hetzelfde netwerk kan die gegevens dan meelezen. De check kijkt alleen: hij vult niets in en verstuurt niets.

- **We kijken naar het echte adres.** Een relatief adres zoals `/login` rekenen we eerst uit, net als de browser. Zonder `action` verstuurt een formulier naar de pagina zelf. Op een `http://`-pagina zijn zulke formulieren dus ook fout.
- **`formaction` op een knop telt apart.** Die vervangt het adres van het formulier. We melden dan de knop, maar alleen als het een verzendknop van een formulier is.
- **Verborgen formulieren tellen mee.** Een loginvenster kan later nog verschijnen.
- **`method="dialog"` telt niet mee.** Zo'n formulier verstuurt niets.
- **We lezen het attribuut, niet `form.action`.** Heeft een formulier een veld met de naam `action`, dan geeft `form.action` dat veld in plaats van het adres.

De controle zelf is van ons. axe-core voert ze enkel uit als extra regel. Zo krijgen we dezelfde selectors als bij de WCAG-regels, en werken iframes en shadow DOM meteen mee. Daarom staat de code in `packages/engine` en niet in `packages/security`.

## Foutcodes

| Code         | Wanneer?                                                                                |
| ------------ | --------------------------------------------------------------------------------------- |
| `timeout`    | Laden duurt langer dan 20 s, de scan langer dan 60 s, of de pagina is groter dan 50 MB  |
| `dns`        | Het domein is niet gevonden                                                             |
| `blocked`    | De SSRF-beveiliging weigert de URL of een redirect ervan, of de URL is ongeldig         |
| `not-html`   | Een pdf, json, download of leeg antwoord                                                |
| `http-error` | De server geeft status 400 of hoger, is onbereikbaar, of heeft een ongeldig certificaat |
| `internal`   | Een fout in onze scanner, of de pagina navigeerde weg tijdens de controles              |

Het contract heeft geen aparte code voor een te grote pagina. Die valt daarom onder `timeout`.

## Keuzes

- **Een nieuwe browser per scan.** Cookies of een lek van de ene site raken de volgende scan niet. Het kost wel opstarttijd per scan.
- **De sandbox van Chromium staat aan.** Playwright zet die standaard uit, maar wij openen vreemde sites.
- **Een geweigerde afbeelding laat de scan niet mislukken**, een geweigerde pagina wel. Een limiet die bereikt is, laat de scan altijd mislukken: een half geladen pagina zou problemen verbergen.
- **Vast venster van 1280 × 800, vaste user-agent en zo weinig mogelijk animatie.** Zo zien twee scans van dezelfde pagina hetzelfde.

## Zelf proberen

Installeer één keer de browser: `pnpm --filter @wcs/engine exec playwright install chromium`. Of zet `CHROMIUM_PATH` op het pad van een Chrome die je al hebt.

Zet daarna `SSRF_ALLOW_TESTSITE=127.0.0.1:4000` in `.env`, start `pnpm --filter @wcs/testsite dev` en voer in een tweede terminal uit:

```
pnpm scan http://127.0.0.1:4000/pages/label.html
```

De scan komt in de map `scans`. Twee scans vergelijken staat in [scans-vergelijken.md](scans-vergelijken.md).

Gebruik `127.0.0.1` en niet `localhost`: de uitzondering geldt alleen voor precies dat adres.

## Grenzen

- Verstuurt JavaScript de gegevens, dan ziet de formuliercheck dat niet.
- Met `upgrade-insecure-requests` in de CSP maakt de browser zelf `https://` van het adres. Wij melden het formulier dan toch.
- Inhoud die later dan 500 ms na het laden verschijnt, kan ontbreken.
- Een iframe met het attribuut `sandbox`, of een `lazy` iframe onderaan de pagina, kan ontbreken in het resultaat.
- De scanner klikt nergens op. Een cookiemelding blijft dus staan en telt mee.
- In een Docker-container kan de sandbox extra rechten nodig hebben. Dat hebben we nog niet getest.

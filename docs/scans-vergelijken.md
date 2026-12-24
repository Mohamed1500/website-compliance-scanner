# Twee scans bewaren en vergelijken

Trello #30, niveau 2 van het prototype. Code: `apps/cli/src`.

Met twee commando's doorloop je het hele idee van ons project: een pagina scannen, ze wijzigen, opnieuw scannen en zien wat er veranderd is.

| Commando                               | Wat doet het?                                                              |
| -------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm scan <url>`                      | Scant één pagina, toont de fouten en bewaart de scan in de map `scans`     |
| `pnpm compare`                         | Vergelijkt de laatste twee scans van de pagina die je het laatst scande    |
| `pnpm compare <oud.json> <nieuw.json>` | Vergelijkt twee scans die je zelf kiest. De datum bepaalt welke de oude is |

## Demo stap voor stap

**Eén keer klaarzetten.** Docker en een database zijn niet nodig.

1. `pnpm install`
2. `pnpm --filter @wcs/engine exec playwright install chromium`
3. Maak in de hoofdmap een bestand `.env` met deze regel. Heb je al een `.env`, voeg ze dan toe.

   ```
   SSRF_ALLOW_TESTSITE=127.0.0.1:4000
   ```

**De demo.** Start de testsite in een eerste terminal en laat die open:

```
pnpm --filter @wcs/testsite dev
```

In een tweede terminal:

1. Scan de pagina. Er zijn 6 fouten.

   ```
   pnpm scan http://127.0.0.1:4000/pages/demo.html
   ```

2. Open `apps/testsite/pages/demo.html` en wijzig twee dingen:
   - Los een fout op: zet `alt="Blauwe koersfiets"` in de `<img>` van de koersfiets.
   - Voeg vooraan een fiets toe, met een invoerveld zonder label. Plak dit net onder `<ul>`:

     ```html
     <li><h2>Plooifiets</h2><input type="number" /></li>
     ```

3. Scan opnieuw met hetzelfde commando en vergelijk daarna:

   ```
   pnpm compare
   ```

4. Zet de pagina terug: `git restore apps/testsite/pages/demo.html`

**Wat zie je?** 1 nieuw probleem (het invoerveld), 1 opgelost (de koersfiets) en 5 nog aanwezig. Alle fietsen schoven een plaats op, dus `li:nth-child(1)` wijst nu naar een andere fiets. De baseline kijkt enkel naar die selector. Ze telt 3 nieuwe, 3 opgeloste en 3 nog aanwezige problemen, en van die laatste koppelt ze er 2 aan de prijs van een andere fiets.

**Waar het fout gaat.** Voeg je vooraan een fiets toe met een afbeelding zonder `alt`, terwijl je de koersfiets herstelt, dan koppelt ons algoritme die twee afbeeldingen aan elkaar (score 0,83). Het zegt dan nog aanwezig, terwijl er één opgelost en één nieuw is. Dat is de zwakke plek "eén weg, een gelijkaardig erbij" uit [matching.md](matching.md#waar-gaat-het-fout).

## Hoe werkt het?

1. `scan.ts` laat de scanner de pagina openen en controleren. Elke fout krijgt een id.
2. `store.ts` schrijft de scan naar één JSON-bestand: de URL, het tijdstip, de versie van axe-core, de gecontroleerde regels en de fouten.
3. `compare.ts` geeft de fouten van twee scans aan het algoritme uit `packages/matching`.
4. `print.ts` maakt er tekst van voor de terminal.

De matching weet niet waar de fouten vandaan komen. Komt er later een database (#10), dan vervangen we alleen `store.ts`.

## Keuzes

- **Een mislukte scan bewaren we niet.** Anders lijken alle problemen opgelost.
- **Alleen scans van dezelfde URL.** We vergelijken de URL na `normalizeUrl`, zodat een `/` op het einde geen verschil maakt.
- **Alleen regels die beide scans controleerden.** Komen de headers (#8) en formulieren (#9) erbij, dan lijken die problemen anders allemaal nieuw. De overgeslagen regels staan bij "Let op".
- **"Niet meer zeker" staat apart.** Was iets een fout en kan axe-core het nu niet beoordelen, dan is het niet opgelost maar zelf na te kijken. De baseline kent dat onderscheid niet. In de tabel onderaan telt het bij opgelost, zodat beide rijen hetzelfde tellen.
- **De map `scans` staat niet op GitHub.** Er zit tekst van gescande sites in. Je mag de map altijd leegmaken.

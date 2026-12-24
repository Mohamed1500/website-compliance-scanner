# 6. Prototype en planning

Dit hoofdstuk legt vast wat we in januari tonen, wat daarvoor nog ontbreekt en wat naar semester 2 gaat. Stand: 24 december 2026. De scope en de verdeling zijn een voorstel tot het team akkoord is.

## Doel van het prototype

Het prototype moet één ding bewijzen: **we herkennen hetzelfde probleem in twee scans, ook als de HTML intussen veranderd is.** Dat is het moeilijkste deel van het project. Een formulier en een database zijn ook nodig, maar daarvan weten we dat ze te bouwen zijn.

Daarvoor volstaat een terminal. Hoe iemand het product gebruikt, tonen we met een klikbaar prototype in Figma. Zo hoeft de frontend nog niet gebouwd te zijn.

## Wat werkt al?

| Onderdeel             | Wat kan het?                                                             | Kaart    |
| --------------------- | ------------------------------------------------------------------------ | -------- |
| Repo en CI            | Controleert opmaak, types en tests bij elke pull request                 | #1       |
| Finding-contract      | Eén vaste vorm voor elk gevonden probleem                                | #2       |
| Testsite              | Zeven pagina's met 20 bewuste fouten, en instelbare securityheaders      | #4, #12  |
| Baseline en algoritme | Verdelen problemen in nieuw, opgelost en nog aanwezig                    | #15, #16 |
| Mutatieset            | 67 paren van een oude en een gewijzigde pagina, met het juiste antwoord  | #17      |
| Meting                | Vergelijkt baseline en algoritme en schrijft een rapport                 | #18      |
| Demo van niveau 1     | Toont één paar uit de mutatieset met beide versies: `pnpm demo`          | #29      |
| SSRF-beveiliging      | Weigert interne adressen, vóór en tijdens de scan                        | #3       |
| Scanner               | Opent een URL en zoekt fouten met vijf WCAG-regels: `pnpm scan`          | #6, #7   |
| Figma-prototype       | Eerste versie van alle schermen, klikbaar. Dit is een ontwerp, geen code | #31      |

## Wat werkt nog niet?

| Onderdeel                             | Stand                                                                                                            | Kaart    |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| Header- en formuliercheck             | Niet gestart                                                                                                     | #8, #9   |
| Twee echte scans vergelijken          | Gebouwd, wacht op review in [pull request 19](https://github.com/Mohamed1500/website-compliance-scanner/pull/19) | #30      |
| Database en API                       | Datamodel ontworpen, niet gebouwd. De API heeft alleen `/health`                                                 | #10, #11 |
| Pagina met resultaten en vergelijking | Niet gestart. De frontend toont alleen of de API bereikbaar is                                                   | #14      |

## Wat tonen we in januari?

Het gesprek heeft drie delen:

| Deel             | Wat tonen we?                                                                               | Waar staat het?                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1. Architectuur  | Uit welke delen het systeem bestaat, hoe een scan verloopt en waarom we dat zo kozen        | Hoofdstuk 3, [datamodel](../datamodel.md) en de [ADR's](../adr)                          |
| 2. Prototype     | Hoe de gebruiker het product gebruikt, en hoe we hetzelfde probleem herkennen in twee scans | Het Figma-prototype en de drie niveaus hieronder                                         |
| 3. Wat is gedaan | Wat werkt, wie het maakte en wie het nakeek, met de eerste cijfers                          | "Wat werkt al?", [hoofdstuk 5](05-onderzoek-en-evaluatie.md), Trello en de pull requests |

Bij de architectuur zeggen we telkens welke delen al bestaan en welke alleen ontworpen zijn. Dat staat in [hoofdstuk 3](03-architectuur.md).

**Minimum voor januari:** de architectuur, het klikbare Figma-prototype en niveau 1 (`pnpm demo`).

### Klikbaar prototype in Figma

Het prototype volgt één ontwikkelaar: een URL ingeven, de resultaten bekijken en die met de vorige scan vergelijken. De link staat op Trello-kaart #31.

| Scherm          | Wat toont het?                                                      | User story     |
| --------------- | ------------------------------------------------------------------- | -------------- |
| 1. Start        | Een URL ingeven en vroegere scans terugvinden                       | US1, US6       |
| 2. Scan bezig   | De stappen van een scan, en vier foutmeldingen als de scan mislukt  | US1, US2, US5  |
| 3. Resultaten   | De tien regels, met uitleg en het element. Een tab per categorie    | US3, US4       |
| 4. Geschiedenis | Alle scans van dezelfde pagina, en er twee kiezen om te vergelijken | US6            |
| 5. Vergelijking | Nieuw, opgelost en nog aanwezig, met de score en het vorige element | US7, US8, US11 |

![Vergelijking van twee scans in het Figma-prototype](prototype/5-vergelijking.png)

De andere schermen: [start](prototype/1-start.png), [scan bezig](prototype/2-scan-bezig.png), [resultaten](prototype/3-resultaten.png) en [geschiedenis](prototype/4-geschiedenis.png).

**Wat is echt en wat niet?**

- De toegankelijkheidsproblemen en hun scores komen uit ons eigen algoritme. We gebruikten de pagina `webwinkel` met een extra div, en pasten daarna één alt-tekst en één kleur aan. Zo komen de drie statussen voor.
- De securityproblemen zijn verzonnen, want de headerparser (#8) bestaat nog niet. De URL's, datums en mislukte scans zijn ook voorbeelden.
- De kleuren voldoen aan het contrast van WCAG 1.4.3, en elke status heeft een icoon en tekst. Zo volgt het ontwerp onze eigen regels.

### Drie niveaus voor de werkende code

Voor de code werken we in drie niveaus. Elk niveau is op zich te tonen, dus een vertraging in het volgende niveau breekt de demo niet.

#### Niveau 1: minimum

De vergelijking op de mutatieset, in de terminal.

1. Toon een oude en een gewijzigde pagina naast elkaar in de browser.
2. Vergelijk ze met de baseline en met ons algoritme.
3. Toon de cijfers over de hele testset.

Goed voorbeeld: de pagina `webwinkel` met een extra div rond elk fout element. Er zijn 9 problemen en er is er geen enkel opgelost of bijgekomen.

| Versie          | Nog aanwezig | Nieuw | Opgelost |
| --------------- | ------------ | ----- | -------- |
| Juist antwoord  | 9            | 0     | 0        |
| Baseline        | 1            | 8     | 8        |
| Eigen algoritme | 9            | 0     | 0        |

**Stand: klaar.** `pnpm demo` doet deze drie stappen, met uitleg in [matching.md](../matching.md#zelf-uitvoeren). Met `pnpm demo button-name--andere-volgorde` tonen we ook een paar waar ons algoritme fout gaat. Het commando is op 23 en 24 december getest op Windows, op de laptop van Adam.

#### Niveau 2: doel

Een echte scan van onze eigen testsite, van begin tot eind.

1. Scan een pagina van de testsite.
2. Wijzig de pagina.
3. Scan opnieuw.
4. Toon wat nieuw, opgelost en nog aanwezig is.

De scanner (#6) en de vijf toegankelijkheidsregels (#7) zijn klaar.

**Het vergelijken is gebouwd en wacht op review** (#30, [pull request 19](https://github.com/Mohamed1500/website-compliance-scanner/pull/19)). `pnpm scan` bewaart dan elke scan als JSON-bestand, en `pnpm compare` vergelijkt de laatste twee. Een bestand volstaat zolang er geen database is. Nog te doen: testen op Windows.

De demo gebruikt een aparte pagina van de testsite, `demo.html`. Na de wijzigingen uit het draaiboek verwachten we:

| Versie                            | Nog aanwezig | Nieuw | Opgelost |
| --------------------------------- | ------------ | ----- | -------- |
| Juist antwoord en eigen algoritme | 5            | 1     | 1        |
| Baseline                          | 3            | 3     | 3        |

De headerparser (#8) en de formuliercheck (#9) maken dit niveau vollediger: dan tonen we ook securityproblemen. Ze houden de demo niet tegen.

#### Niveau 3: als er tijd over is

- Een geblokkeerde URL in de demo. De SSRF-beveiliging (#3) is klaar.
- Database en API (#10, #11).
- Eén eenvoudige pagina met de vergelijkingstabel (#14).

**Vaste grens:** tijdens de demo scannen we alleen onze eigen testsite.

## Verschil met ons projectvoorstel

In V4 staat voor januari een volledige MVP: tien controles, SSRF-beveiliging, opslag en een vergelijkingstabel. Niveau 1 en 2 zijn minder dan dat.

De reden is de volgorde. We bouwden eerst de matching en de meting, omdat dat het moeilijkste deel is. Daarnaast vraagt deze fase een analyse, en die krijgt nu voorrang op code. We schrappen niets uit V4: wat in januari niet af is, komt aan het begin van semester 2. Dat zeggen we zelf in het gesprek.

## Planning

De analyse gaat voor. De code daarna spreiden we over de rest van de vakantie, zodat er ook tijd is om te studeren voor de examens. Trello heeft de actuele data en verdeling.

| Tegen            | Wat                                                         | Wie                |
| ---------------- | ----------------------------------------------------------- | ------------------ |
| Klaar            | Analyse A1 en A2                                            | Ilyas              |
| Klaar            | Analyse A3 en A4                                            | Mohamed            |
| Klaar            | Analyse A5 en A6                                            | Adam               |
| Klaar            | Niveau 1: `pnpm demo`, ook getest op Windows                | Adam               |
| Klaar            | SSRF-beveiliging (#3)                                       | Mohamed            |
| Klaar            | Niveau 2: scanner en toegankelijkheidsregels (#6, #7)       | Ilyas              |
| In review        | Niveau 2: twee scans vergelijken (#30)                      | Adam               |
| 30 december      | Figma-prototype nakijken en aanpassen (#31)                 | Adam, met het team |
| 2 januari        | Analyse nalezen (#28)                                       | Iedereen           |
| 2 januari        | Formuliercheck (#9)                                         | Ilyas              |
| Na #30           | Detectie meten (#13), eerst de vijf toegankelijkheidsregels | Ilyas              |
| Als er tijd is   | #8, daarna #10, #11 en #14                                  | Mohamed            |
| Voor het gesprek | Demo uitschrijven en twee keer oefenen (#24)                | Adam, met het team |

De datum van het gesprek kennen we nog niet. We weten alleen dat het na de kerstvakantie is.

**Beslismoment vervallen.** Op 2 januari zouden we beslissen of niveau 2 in de demo past. Dat is niet meer nodig: de scanner (#6) en de regels (#7) waren op 24 december klaar.

## Naar semester 2

1. Wat van de MVP nog ontbreekt: headerparser (#8), database en API (#10, #11) en de webapp (#14).
2. Stabiliteitstest op echte pagina's (#19). Dat kan veilig, want de SSRF-beveiliging is klaar.
3. Vergelijking met bestaande tools (#22, #23).
4. Matching verbeteren op de zwakke plekken uit [hoofdstuk 5](05-onderzoek-en-evaluatie.md).

Buiten scope blijven: meerdere pagina's crawlen, extra regels, accounts, trendgrafieken en uitgebreide rapporten.

## Risico's

| Risico                                                            | Wat doen we?                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| Het vergelijken van twee echte scans werkt niet op de demo-laptop | We tonen het Figma-prototype, niveau 1 en een losse scan            |
| De demo faalt live                                                | We nemen vooraf een video op                                        |
| Kevin of Rikkert vraagt een andere scope                          | We passen dit hoofdstuk en Trello aan binnen 24 uur na het antwoord |
| De cijfers lijken te mooi                                         | We tonen ook de afstelset en de paren waar het algoritme fout gaat  |

## Link met de learning outcomes

- **#eigen planning maken en volgen:** vaste data, een beslismoment dat we konden schrappen omdat het werk eerder klaar was, en een plan als iets niet lukt.
- **#iteratief proces:** elk niveau werkt op zich en bouwt voort op het vorige.

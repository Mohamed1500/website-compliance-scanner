# 5. Onderzoeksvraag en evaluatieplan

Dit hoofdstuk zegt wat we onderzoeken, hoe we dat meten en wat de eerste cijfers tonen. De details staan in [matching.md](../matching.md), [mutatieset.md](../mutatieset.md) en [results/matching.md](../results/matching.md).

## Waarom is dit een onderzoeksvraag?

Een scanner vindt vandaag een knop zonder naam. Een ontwikkelaar zet er een div rond en scant opnieuw. De knop is nog altijd fout, maar staat nu op een andere plaats in de HTML. Wie alleen plaatsen vergelijkt, meldt één opgelost en één nieuw probleem. Beide meldingen zijn vals.

Gebeurt dat vaak, dan vertrouwt niemand de vergelijking nog. Daarom is het herkennen van hetzelfde probleem ons hoofdresultaat, en meten we hoe goed het lukt.

## Onderzoeksvraag

> Hoe betrouwbaar kunnen we individuele problemen tussen twee scans van dezelfde webpagina aan elkaar koppelen wanneer de DOM gewijzigd is, en hoeveel beter doet een algoritme dat meerdere kenmerken combineert het dan een eenvoudige vergelijking op regel en selector?

| Deelvraag                                                                                 | Hoe beantwoorden we ze?                             | Stand op 24 december                    |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------- |
| 1. Welke kenmerken van een element dragen het meest bij aan een juiste koppeling?         | Telkens één kenmerk uitschakelen en opnieuw meten   | Eerste aanwijzing, meting nog te doen   |
| 2. Bij welke soorten DOM-wijzigingen gaat de koppeling fout, en waarom?                   | Cijfers per soort wijziging in de mutatieset        | Eerste antwoord                         |
| 3. Hoeveel problemen melden we onterecht als nieuw of opgelost als er niets gewijzigd is? | Stabiliteitstest: dezelfde pagina meermaals scannen | Nog niet gemeten, gepland in semester 2 |

**Wanneer is het algoritme geslaagd?** Als het op dezelfde paren een hogere F1-score haalt én minder valse meldingen geeft dan de baseline. Dat stond al in ons projectvoorstel, dus voor we de resultaten kenden.

## Methode

We meten twee dingen apart: vindt de scanner de juiste problemen (detectie), en herkent hij ze in een volgende scan (matching)? Zo weten we bij een fout waar ze vandaan komt.

| Onderdeel                 | Wat meet het?           | Hoe kennen we het juiste antwoord?                       | Eigenaar | Stand                        |
| ------------------------- | ----------------------- | -------------------------------------------------------- | -------- | ---------------------------- |
| Testsite met ground truth | Detectie                | We bouwden de fouten zelf in, `expected.json` somt ze op | Ilyas    | Fouten gevonden, tabel volgt |
| Mutatieset                | Matching                | Het script volgt elk fout element tijdens de wijziging   | Adam     | Klaar                        |
| Stabiliteitstest          | Matching op echte sites | Er wijzigt niets, dus elk verschil is vals               | Adam     | Semester 2                   |
| Referentietools           | Detectie                | Geen juist antwoord, wel een vergelijking                | Ilyas    | Semester 2                   |

### Testsite

Zeven pagina's met samen 20 bewuste fouten, en ook juiste elementen om valse meldingen te vinden. De securityheaders zijn per URL in te stellen. In een controle met axe-core en een eenvoudige formuliercheck waren de gevonden fouten precies de verwachte. Dat zegt dat de testpagina's kloppen.

Sinds 24 december bestaat ook onze eigen scanner. Een automatische test vergelijkt hem bij elke pull request met `expected.json`: hij vindt alle 17 toegankelijkheidsfouten en de drie formulierfouten, en meldt niets extra.

### Mutatieset

Een script neemt een pagina, voert één soort wijziging uit en legt vast welk oud probleem bij welk nieuw probleem hoort. Dat geeft 67 paren met negen soorten wijzigingen. De problemen in die paren komen van onze eigen scanner, behalve de formulieren: daarvoor gebruiken we een eenvoudige check tot #9 klaar is.

We verdelen de paren per pagina:

- **Afstelset (21 paren):** hiermee kozen we de gewichten en de drempel.
- **Testset (46 paren):** hiermee meten we. Deze cijfers rapporteren we.

Zouden we afstellen en meten op dezelfde paren, dan meten we vooral hoe goed we die paren kennen.

### Baseline en eigen algoritme

| Versie          | Wanneer horen twee problemen samen?                                                      |
| --------------- | ---------------------------------------------------------------------------------------- |
| Baseline        | Regel en selector zijn exact gelijk                                                      |
| Eigen algoritme | Zelfde regel, en DOM-pad, id, classes, attributen en tekst lijken samen genoeg op elkaar |

Beide versies krijgen exact dezelfde paren. Zonder baseline zegt een score weinig: we zouden niet weten of een eenvoudige aanpak even goed was.

### Stabiliteitstest (semester 2)

We scannen vijf echte pagina's tien keer na elkaar en vergelijken elke scan met de vorige. Dat zijn negen vergelijkingen per pagina, 45 in totaal. Ter controle doen we hetzelfde met een statische pagina van onze testsite. Daar verwachten we nul verschillen. Vinden we er toch, dan ligt het aan onze scanner en niet aan de pagina.

## Metrics

### Matching

| Metric        | Vraag                                             | Berekening                                      |
| ------------- | ------------------------------------------------- | ----------------------------------------------- |
| Precision     | Welk deel van de gemaakte koppelingen is juist?   | juist / (juist + verkeerd)                      |
| Recall        | Welk deel van de verwachte koppelingen vonden we? | juist / verwacht                                |
| F1            | Precision en recall in één cijfer                 | 2 × juist / (juist + verkeerd + verwacht)       |
| Vals nieuw    | Hoeveel meldingen "nieuw" zijn onterecht?         | vals nieuw / alle problemen in de nieuwe scans  |
| Vals opgelost | Hoeveel meldingen "opgelost" zijn onterecht?      | vals opgelost / alle problemen in de oude scans |

De laatste twee zijn voor de gebruiker het belangrijkst: dat zijn de fouten die hij op het scherm ziet.

**Voorbeeld.** Er horen 10 koppelingen te zijn. Het algoritme maakt er 9, waarvan 8 juist. De precision is 8/9 = 89%, de recall 8/10 = 80% en de F1-score 16/19 = 84%.

### Detectie

Per regel tellen we op de testsite wat de scanner juist vindt, ten onrechte meldt en mist. Daaruit volgen precision en recall per regel, voor alle tien de controles. Bij elke fout schrijven we één zin uitleg. Dit is kaart #13. Voor de vijf toegankelijkheidsregels kan dat nu al, en voor de formulieren ook. Voor de headers kan het pas na #8.

Eén geval kan de testsite niet meten: een ontbrekende Strict-Transport-Security. De testsite draait op `http://`, en daar geeft die header terecht geen melding (US4 in [hoofdstuk 2](02-requirements.md)). Dat geval testen we dus rechtstreeks op de headerparser.

## Eerste cijfers

Gemeten op de testset: 46 paren met samen 273 verwachte koppelingen.

| Cijfer        | Baseline | Eigen algoritme |
| ------------- | -------- | --------------- |
| Precision     | 93,5%    | 100,0%          |
| Recall        | 63,4%    | 98,2%           |
| F1            | 75,5%    | 99,1%           |
| Vals nieuw    | 29,4%    | 1,7%            |
| Vals opgelost | 29,2%    | 1,6%            |

Op deze testset is het algoritme geslaagd volgens ons criterium. Van de 46 paren scoort het op 28 beter dan de baseline, op 17 gelijk en op 1 slechter.

### Wat zeggen ze over de deelvragen?

**Deelvraag 1, kenmerken.** Bij het afstellen kregen selector en tag gewicht 0. We denken dat de selector weinig toevoegt omdat het DOM-pad de plaats al beschrijft, en dat de tag binnen één regel bijna altijd gelijk is. Welk van de vijf andere kenmerken het meest bijdraagt, weten we nog niet: ze kregen allemaal hetzelfde gewicht. Daarvoor schakelen we ze één voor één uit en meten we opnieuw op de afstelset.

**Deelvraag 2, wijzigingen.** De baseline heeft het het moeilijkst met een extra div (F1 49,0%). Ons algoritme maakt daar op de testset geen fouten. Het heeft twee zwakke plekken:

- **Andere tekst.** Bij elementen zonder id, classes of attributen blijven alleen plaats en tekst over. Verandert de tekst volledig, dan mist het algoritme de koppeling. Dit is het ene paar waar de baseline wint.
- **Bijna identieke elementen.** Knoppen zonder tekst die naast elkaar staan, verschillen alleen in plaats. Dit zien we op de afstelset, waar de baseline op vier van de zes paren van `button-name` beter scoort.

**Deelvraag 3, stabiliteit.** Nog geen cijfers.

## Hoe ver mogen we deze cijfers vertrouwen?

- **99,1% is geen belofte voor echte sites.** Op de afstelset, met moeilijkere pagina's, haalt het algoritme 89,0% en de baseline 63,1%. Het resultaat hangt dus sterk af van de pagina.
- **We maakten de pagina's en wijzigingen zelf.** Echte sites veranderen vaak op meerdere manieren tegelijk. De stabiliteitstest vangt dat maar deels op, want daar wijzigt de code niet.
- **46 paren zijn geen 46 onafhankelijke metingen.** Ze komen van zes pagina's. Eén moeilijke pagina weegt dus zwaar door.
- **De winst komt vooral van de aanpak, niet van het afstellen.** Met alle gewichten op 1 en drempel 0,5 haalt het algoritme op de testset al 98,4%.
- **De testset is nu bekend.** We passen de gewichten er niet meer op aan. Willen we in semester 2 een betere versie eerlijk meten, dan maken we nieuwe testpagina's.
- **Paginabrede problemen tellen niet mee.** Een ontbrekende header koppelen beide versies op de regel alleen. Dat zou de cijfers mooier maken dan ze zijn.

## Planning van de evaluatie

| Wanneer    | Wat                                                                             | Kaart                |
| ---------- | ------------------------------------------------------------------------------- | -------------------- |
| Klaar      | Testsite, baseline, algoritme, mutatieset, eerste cijfers van de matching       | #4, #12, #15 tot #18 |
| Januari    | Precision en recall van de detectie per regel, de vijf WCAG-regels eerst        | #13                  |
| Semester 2 | Kenmerken één voor één uitschakelen (deelvraag 1)                               | nog geen kaart       |
| Semester 2 | Stabiliteitstest (deelvraag 3)                                                  | #19                  |
| Semester 2 | Vergelijking met pa11y, Lighthouse, MDN HTTP Observatory en securityheaders.com | #22, #23             |
| Semester 2 | Algoritme verbeteren op de zwakke plekken en meten op nieuwe testpagina's       | Matching v2          |

## Link met de learning outcomes

- **#experimenteert:** twee versies op dezelfde gegevens, met een criterium dat vooraf vastlag.
- **#resultaten valideren:** een aparte testset, en een lijst van wat de cijfers niet bewijzen.
- **#kwaliteitscontrole:** de meting is te herhalen met `pnpm --filter @wcs/evaluation eval:matching`.

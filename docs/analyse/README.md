# Analyse van de Website Compliance Scanner

Final Work van Adam Jaidi, Ilyas Fariss en Mohamed Machmache (Erasmushogeschool Brussel, Toegepaste Informatica). Stand: 24 december 2026.

Dit is het startpunt van onze analyse. Hier staat de korte versie, de hoofdstukken geven de uitleg. De basis is ons projectvoorstel V4.

## Samenvatting

**Probleem.** Een ontwikkelaar die zijn webpagina na een wijziging opnieuw scant, krijgt weer een lijst met problemen. Oude en nieuwe staan door elkaar. Hij wil maar één ding weten: wat heeft mijn wijziging veroorzaakt?

**Oplossing.** Onze scanner controleert één pagina op vijf regels voor toegankelijkheid en vijf voor security. Bij een volgende scan toont hij welke problemen nieuw, opgelost of nog aanwezig zijn.

**Onderzoek.** Het moeilijkste is hetzelfde probleem herkennen als de HTML intussen veranderd is. Een extra div rond een knop verandert zijn plaats, maar niet het probleem. We onderzoeken hoe betrouwbaar we problemen tussen twee scans kunnen koppelen, en hoeveel beter dat gaat met meerdere kenmerken dan met alleen de regel en de selector.

**Eerste resultaat.** Op onze testset van 46 paren:

| Cijfer        | Baseline | Eigen algoritme |
| ------------- | -------- | --------------- |
| F1            | 75,5%    | 99,1%           |
| Vals nieuw    | 29,4%    | 1,7%            |
| Vals opgelost | 29,2%    | 1,6%            |

We maakten die pagina's en wijzigingen zelf. De cijfers zijn dus geen belofte voor echte sites. Op de moeilijkere pagina's waarmee we het algoritme afstelden, haalt het 89,0%.

## Inhoud

| Hoofdstuk                                                            | Welke vraag beantwoordt het?                                   | Eigenaar |
| -------------------------------------------------------------------- | -------------------------------------------------------------- | -------- |
| [1. Probleem, doelgroep en bestaande tools](01-probleem-en-markt.md) | Waarom bouwen we dit, voor wie, en wat bestaat er al?          | Ilyas    |
| [2. Requirements](02-requirements.md)                                | Wat moet de scanner kunnen, en hoe goed?                       | Ilyas    |
| [3. Architectuur](03-architectuur.md)                                | Uit welke delen bestaat het systeem, en hoe verloopt een scan? | Mohamed  |
| [4. Security, privacy en ethiek](04-security-en-privacy.md)          | Wat kan er misgaan, en wat doen we eraan?                      | Mohamed  |
| [5. Onderzoeksvraag en evaluatieplan](05-onderzoek-en-evaluatie.md)  | Hoe meten we of het werkt, en wat zijn de eerste cijfers?      | Adam     |
| [6. Prototype en planning](06-prototype-en-planning.md)              | Wat tonen we in januari, en wat komt later?                    | Adam     |

Meer detail:

- [Datamodel](../datamodel.md): de tabellen voor scans, findings en vergelijkingen
- [Matching](../matching.md) en [resultaten](../results/matching.md): hoe het algoritme werkt en alle cijfers
- [Mutatieset](../mutatieset.md): hoe we de 67 paren maken
- [Scanner](../scanner.md) en [SSRF-beveiliging](../ssrf.md): hoe we een vreemde pagina veilig openen
- Ontwerpkeuzes: [tech stack](../adr/001-stack.md), [finding-contract](../adr/002-finding-contract.md) en [matching](../adr/003-matching.md)

## Wat bestaat al?

| Deel                                     | Stand                                                                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Finding-contract, testsite en mutatieset | Klaar                                                                                                                  |
| Baseline, eigen algoritme en meting      | Klaar, te tonen met `pnpm demo`                                                                                        |
| Klikbaar prototype in Figma              | Eerste versie. Dit is een ontwerp, geen code                                                                           |
| SSRF-beveiliging                         | Klaar                                                                                                                  |
| Scanner met vijf WCAG-regels             | Klaar, te proberen met `pnpm scan`                                                                                     |
| Twee echte scans vergelijken             | Gebouwd (#30), wacht op review in [pull request 19](https://github.com/Mohamed1500/website-compliance-scanner/pull/19) |
| Headerparser en formuliercheck           | Ontworpen, nog niet gebouwd                                                                                            |
| Database, API en webapp                  | Ontworpen. Vandaag is er alleen een startpunt                                                                          |

De scanner vindt dus toegankelijkheidsfouten, maar bewaart nog geen scans en toont ze nog niet in de webapp.

## Waar wijken we af van V4?

- **In januari tonen we minder dan de volledige MVP.** We bouwden eerst de matching en de meting, omdat dat het moeilijkste deel is. Wat ontbreekt, komt aan het begin van semester 2. [Hoofdstuk 6](06-prototype-en-planning.md) legt dat uit.
- **Selector en tag tellen niet meer mee in het algoritme.** V4 noemt ze als kenmerk. Bij het afstellen kregen ze gewicht 0. [Hoofdstuk 5](05-onderzoek-en-evaluatie.md) zegt waarom we denken dat dat zo is.

## Begrippen

| Begrip     | Betekenis                                                                               |
| ---------- | --------------------------------------------------------------------------------------- |
| Finding    | Eén gevonden probleem, met de regel en meestal het element                              |
| Matching   | Bepalen welk probleem uit de oude scan hetzelfde is als een probleem uit de nieuwe      |
| Baseline   | De eenvoudige vergelijking: regel en selector moeten exact gelijk zijn                  |
| Regressie  | Een verslechtering na een wijziging                                                     |
| Mutatieset | Paren van een pagina en een gewijzigde versie, waarvan we de juiste koppeling kennen    |
| F1         | Eén cijfer voor hoeveel koppelingen juist zijn en hoeveel we er vonden. 100% is perfect |
| SSRF       | Een aanval waarbij iemand onze server een intern adres laat openen                      |

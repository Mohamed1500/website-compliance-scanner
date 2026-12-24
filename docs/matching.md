# Matching

De matching vergelijkt de findings van een oude en een nieuwe scan en verdeelt ze in `nieuw`, `opgelost` en `nogAanwezig`. De code staat in `packages/matching/src/`.

Er zijn twee versies met dezelfde vorm (`Matcher` in `packages/shared`): de baseline (kaart #15) en ons eigen algoritme (kaart #16). Zo kunnen we ze op dezelfde gegevens meten.

## Baseline

Twee findings horen samen als `ruleId` en `selector` exact gelijk zijn.

1. Leg alle oude findings klaar per combinatie van regel en selector.
2. Zoek voor elke nieuwe finding een oude met dezelfde combinatie. Gevonden: nog aanwezig, en die oude finding is opgebruikt. Niet gevonden: nieuw.
3. De oude findings die overblijven, zijn opgelost.

| Situatie                                      | Wat de baseline doet                                   |
| --------------------------------------------- | ------------------------------------------------------ |
| Paginabrede regel, zonder selector            | Koppelt op de regel alleen                             |
| Zelfde element, andere regel                  | Geen koppeling                                         |
| Twee findings met dezelfde regel en selector  | Elke finding wordt hoogstens één keer gekoppeld        |
| `incomplete` (axe-core is niet zeker)         | Telt niet mee                                          |
| Een probleem gaat van zeker naar `incomplete` | Lijkt opgelost. Geldt voor beide versies, zie onderaan |

## Waar gaat de baseline fout?

- **Vals nieuw en vals opgelost.** Verandert de selector, dan ziet de baseline twee verschillende problemen.
- **Verkeerde koppeling.** Een selector zoals `button:nth-child(2)` kan na een wijziging naar een ander element wijzen. De baseline koppelt dan twee verschillende problemen aan elkaar.

De baseline blijft bewust eenvoudig. Ze is het vergelijkingspunt voor ons eigen algoritme.

## Eigen algoritme

De selector is maar één kenmerk. Ons algoritme vergelijkt er zeven, zodat een probleem herkenbaar blijft als er een paar veranderen.

1. **Kandidaten.** Vergelijk elke oude finding met elke nieuwe van dezelfde regel.
2. **Score.** Bereken per kenmerk een gelijkenis van 0 tot 1 en neem het gewogen gemiddelde.
3. **Drempel.** Paren onder de drempel vallen weg.
4. **Koppelen.** Neem het paar met de hoogste score, koppel het, en ga door met het volgende paar waarvan beide findings nog vrij zijn.
5. **Rest.** Oude findings zonder koppeling zijn opgelost, nieuwe zonder koppeling zijn nieuw.

| Kenmerk    | Gelijkenis                                                                     |
| ---------- | ------------------------------------------------------------------------------ |
| Selector   | Aandeel gemeenschappelijke letterparen                                         |
| DOM-pad    | Langste gemeenschappelijke reeks stappen. Zelfde tag op een andere plaats: 0,5 |
| Tag en id  | Gelijk of niet gelijk                                                          |
| Classes    | Aandeel gemeenschappelijke classes                                             |
| Attributen | Gemiddelde van de letterparen per attribuut                                    |
| Tekst      | Aandeel gemeenschappelijke letterparen                                         |

Hebben beide elementen een kenmerk niet, bijvoorbeeld geen id, dan telt het niet mee. Paginabrede findings koppelen op de regel, zoals in de baseline.

### Voorbeeld

Een knop met tekst "Verzenden" komt in een extra div. Classes, attributen en tekst blijven gelijk en scoren 1. Het DOM-pad verschilt één stap en scoort nog hoog. Het gemiddelde blijft boven de drempel: nog aanwezig.

### Gewichten en drempel

Ze staan in `packages/matching/src/config.ts` en zijn gekozen met `pnpm --filter @wcs/evaluation afstellen`. Dat script probeert op de afstelset elke combinatie van gewicht 0, 1 of 2 per kenmerk, met drempels van 0,30 tot 0,90. Dat zijn 2186 combinaties van gewichten en 13 drempels. Het kiest in deze volgorde:

1. de hoogste F1-score;
2. de minste valse meldingen;
3. de gewichten die het minst afwijken van 1, zodat een kenmerk niet zonder reden wegvalt;
4. de middelste drempel, als er meerdere even goed zijn.

| Kenmerk                                 | Gewicht |
| --------------------------------------- | ------- |
| DOM-pad, id, classes, attributen, tekst | 1       |
| Selector, tag                           | 0       |
| Drempel                                 | 0,65    |

De selector en de tag tellen dus niet mee. Dat was niet ons plan, maar de meting koos het. We verklaren het zo: het DOM-pad zegt al waar het element staat, en de selector telde die plaats dubbel. De tag is binnen één regel bijna altijd gelijk en onderscheidt dus weinig.

De drempel is gevoelig. Op de afstelset daalt de F1-score van 89,0% bij 0,65 naar 85,7% bij 0,70. Onder 0,65 blijft ze boven 88%.

### Waar gaat het fout?

- **Identieke elementen.** Twee icoonknoppen zonder tekst verschillen alleen in plaats. Wisselen ze van plaats of verdwijnt er één, dan kan het algoritme de verkeerde koppelen.
- **Eén weg, een gelijkaardig erbij.** Verdwijnt een knop en komt er elders een gelijkaardige knop met hetzelfde probleem, dan kan de score boven de drempel uitkomen. Het algoritme zegt dan nog aanwezig, terwijl er één opgelost en één nieuw is.
- **Alleen tekst als houvast.** Een element zonder id, classes of attributen heeft enkel zijn plaats en zijn tekst. Krijgt het een heel andere tekst, dan zakt de score onder de drempel.
- **Veel findings.** Het aantal vergelijkingen groeit met oud maal nieuw per regel. 1000 oude en 1000 nieuwe findings van dezelfde regel duurden in een proef ongeveer 2 seconden.

## Resultaten

Gemeten op de testset: 46 paren van zes pagina's die we niet gebruikten om af te stellen. Alle tabellen staan in [results/matching.md](results/matching.md).

| Cijfer        | Betekenis                                               | Baseline | Eigen algoritme |
| ------------- | ------------------------------------------------------- | -------- | --------------- |
| Precision     | Welk deel van de gemaakte koppelingen is juist?         | 93,5%    | 100,0%          |
| Recall        | Welk deel van de verwachte koppelingen is gevonden?     | 63,4%    | 98,2%           |
| F1            | Precision en recall samen                               | 75,5%    | 99,1%           |
| Vals nieuw    | Onterecht nieuw, van alle problemen in de nieuwe scans  | 29,4%    | 1,7%            |
| Vals opgelost | Onterecht opgelost, van alle problemen in de oude scans | 29,2%    | 1,6%            |

Het algoritme voldoet aan het doel uit ons projectvoorstel: een hogere F1-score en minder valse meldingen dan de baseline.

### Waar scoort het gelijk of slechter?

Op de testset scoort het op 28 paren beter, op 17 gelijk en op 1 slechter.

- **Gelijk.** Op die 17 paren hebben beide versies alles juist. Het gaat onder meer om alle zes paren van `forms-http`: daar bevat de selector het adres van het formulier en blijft hij gelijk.
- **Slechter bij andere tekst (F1 91,2% tegenover 100%).** De baseline kijkt niet naar tekst en maakt hier geen fouten. Ons algoritme mist de vijf koppelingen van `color-contrast--andere-tekst`. Die elementen hebben geen id, classes of attributen, dus de nieuwe tekst telt voor de helft van de score.
- **Slechter bij bijna identieke elementen.** Dit zien we op de afstelset. Op vier van de zes paren van `button-name` scoort de baseline beter. De knoppen daar hebben geen tekst en verschillen alleen in plaats. Alle twaalf verkeerde koppelingen gaan over zulke elementen, met scores van 0,94 tot 1,00. Een hogere drempel lost dat dus niet op.

### Hoe zeker zijn deze cijfers?

- **99,1% is geen belofte voor echte sites.** Onze testset is makkelijker dan de afstelset, waar het algoritme 89,0% haalt en de baseline 63,1%. In de afstelset staan identieke knoppen vlak naast elkaar. In de testset staan ze meestal in een eigen rij of kaart, zodat het DOM-pad ze uit elkaar houdt.
- **Afstellen hielp niet overal.** Met de startwaarden is de F1-score op de testset 98,4%, dus het verschil is klein. Afgesteld maakt het algoritme geen verkeerde koppelingen meer (eerst 7), maar het geeft meer valse meldingen (10 in plaats van 0). De winst op de baseline komt vooral van de aanpak, niet van het afstellen.
- **De testset was niet helemaal onbekend.** Bij het bouwen (kaart #16) deden we een kleine proef op vier testpagina's, waaronder `color-contrast` en `image-alt`. De gewichten hebben we daar niet op gekozen.
- **Eigen wijzigingen.** We hebben de pagina's en de wijzigingen zelf gemaakt. De stabiliteitstest op echte pagina's volgt in semester 2.
- **Paginabrede problemen** zoals een ontbrekende header zitten niet in de cijfers. Beide versies koppelen die op de regel alleen en geven dus hetzelfde antwoord.

We passen de gewichten nu niet meer aan op basis van de testset. Anders meten we niet meer eerlijk.

### Zelf uitvoeren

Demo van één paar in de terminal:

```sh
pnpm demo                                  # webwinkel met een extra div
pnpm demo button-name--andere-volgorde     # hier gaat ons algoritme fout
```

De demo toont per probleem het juiste antwoord, wat de baseline zegt en wat ons algoritme zegt. Daaronder staan de cijfers van de testset. Open het getoonde `index.html` om de oude en de nieuwe pagina naast elkaar te zien. Er is geen internet, Playwright-browser of database nodig. Met een onbekende naam krijg je de lijst van alle 67 paren.

Voor de meting zelf:

| Commando (`pnpm --filter @wcs/evaluation ...`) | Wat doet het?                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| `scan:mutatieset`                              | Scant de mutatieset in Chromium en bewaart de findings in `packages/evaluation/data` |
| `afstellen`                                    | Zoekt de beste gewichten en drempel op de afstelset                                  |
| `eval:matching`                                | Meet beide versies en schrijft `docs/results/matching.md`                            |

Alleen het eerste commando heeft een browser nodig. Installeer die één keer met `pnpm --filter @wcs/evaluation exec playwright install chromium`. De scan gebruikt onze eigen scanner voor de WCAG-regels, en een eenvoudige formuliercheck tot #9 klaar is.

## Beperking van beide versies

Wordt een overtreding in de nieuwe scan `incomplete`, dan melden we ze als opgelost, terwijl we dat niet zeker weten. Voor de MVP houden we de afspraak dat `incomplete` niet meetelt. Toon die gevallen daarom apart naast de vergelijking.

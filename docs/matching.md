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

Een knop met tekst "Verzenden" komt in een extra div. Tag, classes, attributen en tekst blijven gelijk en scoren 1. Het DOM-pad verschilt één stap en scoort nog hoog. Alleen de selector verandert sterk. Het gemiddelde blijft ruim boven de drempel: nog aanwezig.

### Gewichten en drempel

Ze staan in `packages/matching/src/config.ts`. Nu telt elk kenmerk even zwaar en is de drempel 0,5. Dat zijn startwaarden. We stellen ze af op de afstelset van de mutatieset en meten daarna op andere paren (kaarten #17 en #18). Met gewicht 0 schakel je een kenmerk uit, zodat we kunnen meten hoeveel het bijdraagt.

### Waar gaat het fout?

- **Identieke elementen.** Twee icoonknoppen zonder tekst verschillen alleen in plaats. Wisselen ze van plaats of verdwijnt er één, dan kan het algoritme de verkeerde koppelen.
- **Eén weg, een gelijkaardig erbij.** Verdwijnt een knop en komt er elders een gelijkaardige knop met hetzelfde probleem, dan kan de score boven de drempel uitkomen. Het algoritme zegt dan nog aanwezig, terwijl er één opgelost en één nieuw is.
- **Veel findings.** Het aantal vergelijkingen groeit met oud maal nieuw per regel. 1000 oude en 1000 nieuwe findings van dezelfde regel duurden in een proef ongeveer 2 seconden.

## Beperking van beide versies

Wordt een overtreding in de nieuwe scan `incomplete`, dan melden we ze als opgelost, terwijl we dat niet zeker weten. Voor de MVP houden we de afspraak dat `incomplete` niet meetelt. Toon die gevallen daarom apart naast de vergelijking.

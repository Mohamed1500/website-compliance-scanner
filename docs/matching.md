# Matching

De matching vergelijkt de findings van een oude en een nieuwe scan en verdeelt ze in `nieuw`, `opgelost` en `nogAanwezig`. De code staat in `packages/matching/src/`.

Er komen twee versies met dezelfde vorm (`Matcher` in `packages/shared`): de baseline (kaart #15) en ons eigen algoritme (kaart #16). Zo kunnen we ze op dezelfde gegevens meten.

## Baseline

Twee findings horen samen als `ruleId` en `selector` exact gelijk zijn.

1. Leg alle oude findings klaar per combinatie van regel en selector.
2. Zoek voor elke nieuwe finding een oude met dezelfde combinatie. Gevonden: nog aanwezig, en die oude finding is opgebruikt. Niet gevonden: nieuw.
3. De oude findings die overblijven, zijn opgelost.

| Situatie                                      | Wat de baseline doet                                |
| --------------------------------------------- | --------------------------------------------------- |
| Paginabrede regel, zonder selector            | Koppelt op de regel alleen                          |
| Zelfde element, andere regel                  | Geen koppeling                                      |
| Twee findings met dezelfde regel en selector  | Elke finding wordt hoogstens één keer gekoppeld     |
| `incomplete` (axe-core is niet zeker)         | Telt niet mee                                       |
| Een probleem gaat van zeker naar `incomplete` | Lijkt opgelost. Beperking, te bekijken in kaart #16 |

## Waar gaat de baseline fout?

- **Vals nieuw en vals opgelost.** Verandert de selector, dan ziet de baseline twee verschillende problemen.
- **Verkeerde koppeling.** Een selector zoals `button:nth-child(2)` kan na een wijziging naar een ander element wijzen. De baseline koppelt dan twee verschillende problemen aan elkaar.

De baseline blijft bewust eenvoudig. Ze is het vergelijkingspunt voor ons eigen algoritme.

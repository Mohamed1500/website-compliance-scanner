# Resultaten van de matching

Dit bestand is gemaakt met `pnpm --filter @wcs/evaluation eval:matching`. Pas het niet met de hand aan. De uitleg staat in [matching.md](../matching.md).

## Testset

| Versie                        | Precision | Recall | F1    | Vals nieuw | Vals opgelost | Juist       | Verkeerd |
| ----------------------------- | --------- | ------ | ----- | ---------- | ------------- | ----------- | -------- |
| Baseline                      | 93,5%     | 63,4%  | 75,5% | 29,4%      | 29,2%         | 173 van 273 | 12       |
| Eigen algoritme, startwaarden | 97,5%     | 99,3%  | 98,4% | 0,0%       | 0,0%          | 271 van 273 | 7        |
| Eigen algoritme, afgesteld    | 100,0%    | 98,2%  | 99,1% | 1,7%       | 1,6%          | 268 van 273 | 0        |

## Per soort wijziging (testset)

| Wijziging             | Paren | F1 baseline | F1 eigen | Verschil            | Verkeerd baseline / eigen | Vals nieuw + opgelost baseline / eigen |
| --------------------- | ----- | ----------- | -------- | ------------------- | ------------------------- | -------------------------------------- |
| extra-div             | 6     | 49,0%       | 100,0%   | beter (51,0)        | 0 / 0                     | 50 / 0                                 |
| andere-volgorde       | 6     | 72,1%       | 100,0%   | beter (27,9)        | 2 / 0                     | 26 / 0                                 |
| element-ervoor        | 6     | 85,3%       | 100,0%   | beter (14,7)        | 2 / 0                     | 12 / 0                                 |
| andere-tekst          | 4     | 100,0%      | 91,2%    | **slechter** (-8,8) | 0 / 0                     | 0 / 10                                 |
| overtreding-weg       | 6     | 57,1%       | 100,0%   | beter (42,9)        | 4 / 0                     | 15 / 0                                 |
| overtreding-erbij     | 6     | 58,6%       | 100,0%   | beter (41,4)        | 4 / 0                     | 32 / 0                                 |
| overtreding-vervangen | 6     | 72,7%       | 100,0%   | beter (27,3)        | 0 / 0                     | 18 / 0                                 |
| andere-classes        | 3     | 84,4%       | 100,0%   | beter (15,6)        | 0 / 0                     | 14 / 0                                 |
| andere-id             | 3     | 89,4%       | 100,0%   | beter (10,6)        | 0 / 0                     | 10 / 0                                 |

## Per pagina (testset)

| Pagina         | Paren | F1 baseline | F1 eigen | Verschil     | Verkeerd baseline / eigen | Vals nieuw + opgelost baseline / eigen |
| -------------- | ----- | ----------- | -------- | ------------ | ------------------------- | -------------------------------------- |
| color-contrast | 7     | 33,3%       | 91,8%    | beter (58,5) | 12 / 0                    | 25 / 10                                |
| image-alt      | 6     | 72,0%       | 100,0%   | beter (28,0) | 0 / 0                     | 14 / 0                                 |
| forms-http     | 6     | 100,0%      | 100,0%   | gelijk       | 0 / 0                     | 0 / 0                                  |
| webwinkel      | 9     | 82,3%       | 100,0%   | beter (17,7) | 0 / 0                     | 44 / 0                                 |
| contact        | 9     | 87,9%       | 100,0%   | beter (12,1) | 0 / 0                     | 22 / 0                                 |
| dashboard      | 9     | 72,7%       | 100,0%   | beter (27,3) | 0 / 0                     | 72 / 0                                 |

## Paren waar het eigen algoritme slechter scoort (testset)

Van de 46 paren scoort het eigen algoritme op 28 beter, op 17 gelijk en op 1 slechter dan de baseline.

| Paar                         | Paren | F1 baseline | F1 eigen | Verschil              | Verkeerd baseline / eigen | Vals nieuw + opgelost baseline / eigen |
| ---------------------------- | ----- | ----------- | -------- | --------------------- | ------------------------- | -------------------------------------- |
| color-contrast--andere-tekst | 1     | 100,0%      | 0,0%     | **slechter** (-100,0) | 0 / 0                     | 0 / 10                                 |

## Afstelset, ter vergelijking

Op deze paren zijn de gewichten en de drempel gekozen. Gebruik deze cijfers dus niet als resultaat.

| Versie                        | Precision | Recall | F1    | Vals nieuw | Vals opgelost | Juist      | Verkeerd |
| ----------------------------- | --------- | ------ | ----- | ---------- | ------------- | ---------- | -------- |
| Baseline                      | 82,8%     | 51,0%  | 63,1% | 35,1%      | 36,0%         | 53 van 104 | 11       |
| Eigen algoritme, startwaarden | 84,0%     | 85,6%  | 84,8% | 0,9%       | 2,6%          | 89 van 104 | 17       |
| Eigen algoritme, afgesteld    | 88,6%     | 89,4%  | 89,0% | 0,9%       | 2,6%          | 93 van 104 | 12       |

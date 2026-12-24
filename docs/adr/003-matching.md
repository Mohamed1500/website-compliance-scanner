# ADR 003: matching-algoritme

- **Datum:** 22 december 2026
- **Voorstel van:** Adam
- **Status:** aanvaard, goedgekeurd door Ilyas in [pull request 4](https://github.com/Mohamed1500/website-compliance-scanner/pull/4)

## Context

De baseline koppelt findings alleen als regel en selector exact gelijk zijn. Eén extra div geeft dan een vals opgelost en een vals nieuw probleem. We willen een algoritme dat tegen zulke wijzigingen kan en dat we zelf kunnen uitleggen.

## Beslissing

| Onderwerp    | Keuze                                                             |
| ------------ | ----------------------------------------------------------------- |
| Score        | Gewogen gemiddelde van zeven kenmerken                            |
| Koppelen     | Greedy: telkens het paar met de hoogste score, 1-op-1             |
| Startwaarden | Alle gewichten 1, drempel 0,5                                     |
| Configuratie | Gewichten en drempel in één bestand, op te slaan per vergelijking |

De werking staat in [matching.md](../matching.md).

## Waarom

- **Meerdere kenmerken.** Elke wijziging raakt andere kenmerken. Een extra div verandert het DOM-pad, een vertaling verandert de tekst.
- **Greedy.** Elke koppeling is uit te leggen: dit was het best gelijkende paar dat nog vrij was. De score van dat paar staat in de databank.
- **Gelijke gewichten.** We hebben nog geen meting die andere gewichten rechtvaardigt. Zelf gekozen getallen zouden willekeurig zijn.
- **Ontbrekende kenmerken tellen niet mee.** Dat twee knoppen allebei geen id hebben, maakt ze niet gelijk.

## Alternatieven

- **Hongaars algoritme:** zoekt de verdeling met de hoogste totale score. Greedy kan een iets lagere totaalscore geven als twee findings dezelfde partner willen. De hoogste totaalscore is niet altijd de juiste koppeling: een zeer goed paar kan opgebroken worden om twee andere paren te verbeteren. Het is ook moeilijker uit te leggen. Toont de mutatieset dat greedy vaak fout kiest, dan vergelijken we beide.
- **Regels na elkaar** (eerst selector, dan id, dan tekst): eenvoudig, maar de volgorde beslist alles en er is geen score om te tonen.
- **Machine learning:** we hebben te weinig voorbeelden, en de keuzes zijn moeilijk te verklaren.

## Gevolgen

- De startwaarden zijn vervangen na het afstellen in kaart #18. Selector en tag kregen gewicht 0, dus er tellen nog vijf kenmerken mee. Zie de resultaten in [matching.md](../matching.md).
- Het algoritme vergelijkt elk paar binnen een regel. Bij duizenden problemen op één pagina wordt dat traag.

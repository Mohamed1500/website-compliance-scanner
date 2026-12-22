# Mutatieset

Met de mutatieset meten we of de matching de juiste problemen aan elkaar koppelt. Een paar bestaat uit een oude pagina, een gewijzigde versie en de verwachte koppeling. De code staat in `packages/evaluation/src/mutatieset/`.

Bekijk de paren met `pnpm --filter @wcs/evaluation mutatieset`. De pagina's en `expected-mapping.json` komen in `packages/evaluation/dist/mutatieset`. We bewaren ze niet in Git, want het script maakt elke keer precies dezelfde.

## Hoe werkt het?

1. Laad een pagina waarvan we weten welke elementen fout zijn.
2. Onthoud elk fout element zelf, niet zijn selector.
3. Voer één soort wijziging uit.
4. Kijk waar elk element nu staat. Dat is de verwachte koppeling. Is het element weg, dan is het probleem opgelost. Is het er pas bij gekomen, dan is het nieuw.

Zo weten we het juiste antwoord zonder de matching zelf te gebruiken.

## Pagina's

- **Vijf testpagina's van kaart #12.** We verwijderen de id's zoals `btn-fout-1`. Anders blijft elke selector gelijk en scoort de baseline vanzelf goed.
- **Vier bronpagina's** in `packages/evaluation/bronpaginas`: webwinkel, nieuws, contact en dashboard. Ze lijken meer op echte sites, met classes, enkele id's, en lijsten met bijna gelijke elementen.

## Wijzigingen

| Mutatie                 | Wat verandert er?                                    | Verwacht                |
| ----------------------- | ---------------------------------------------------- | ----------------------- |
| `extra-div`             | Een div rond elk fout element                        | Nog aanwezig            |
| `andere-volgorde`       | De lijst rond de foute elementen staat omgekeerd     | Nog aanwezig            |
| `element-ervoor`        | Een nieuw element voor elk fout element              | Nog aanwezig            |
| `andere-classes`        | Alle classes krijgen een andere naam                 | Nog aanwezig            |
| `andere-id`             | Alle id's krijgen een andere naam                    | Nog aanwezig            |
| `andere-tekst`          | Teksten met te weinig contrast krijgen andere inhoud | Nog aanwezig            |
| `overtreding-weg`       | Per regel verdwijnt het eerste foute element         | Eén opgelost            |
| `overtreding-erbij`     | Per regel komt er vooraan een fout element bij       | Eén nieuw               |
| `overtreding-vervangen` | De vorige twee samen                                 | Eén opgelost, één nieuw |

De eerste acht staan in ons projectvoorstel. De negende is het lastigste geval: het nieuwe element lijkt op het verdwenen element, maar is een ander probleem.

Heeft een pagina bijvoorbeeld geen classes, dan maken we voor `andere-classes` geen paar. Zo komen we op 67 paren.

## Afstelset en testset

| Deel      | Pagina's                                                             | Paren |
| --------- | -------------------------------------------------------------------- | ----- |
| Afstelset | button-name, label, nieuws                                           | 21    |
| Testset   | color-contrast, image-alt, forms-http, webwinkel, contact, dashboard | 46    |

Gewichten en drempel kiezen we alleen met de afstelset. De cijfers in ons rapport komen van de testset. We splitsen per pagina en niet per paar, want paren van dezelfde pagina lijken te veel op elkaar.

**Wijzig deze verdeling niet nadat je resultaten van de testset gezien hebt.**

## Controle

Op 22 december 2026 zijn alle 134 pagina's (oud en nieuw) gescand in Chromium met axe-core 4.14.1. De formulieren zijn met een eigen eenvoudige check gecontroleerd. Op elke pagina waren de gevonden problemen precies de verwachte.

## Beperkingen

- We hebben de wijzigingen zelf bedacht. Echte sites veranderen soms op meerdere manieren tegelijk.
- `andere-id`, `andere-classes` en `andere-tekst` hebben minder paren, omdat niet elke pagina id's, classes of tekst met te weinig contrast heeft.
- Paginabrede problemen zitten er niet in. Die koppelen op de regel alleen en rapporteren we apart.

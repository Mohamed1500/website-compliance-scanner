# ADR 002: finding-contract

- **Datum:** 22 december 2026
- **Voorstel van:** Adam
- **Status:** aanvaard, goedgekeurd door Mohamed in [pull request 2](https://github.com/Mohamed1500/website-compliance-scanner/pull/2)

## Context

De scanner maakt findings, de API bewaart ze, de matching vergelijkt ze en de frontend toont ze. Drie personen bouwen daaraan. We leggen daarom eerst één vorm vast in `packages/shared`. Sommige regels gaan over één element, andere over de hele pagina.

## Beslissing

| Onderwerp | Keuze                                                      |
| --------- | ---------------------------------------------------------- |
| Element   | `element` is `null` of volledig, afgedwongen door het type |
| Categorie | Staat in `RULES`, niet in elke finding                     |
| Tekst     | We bewaren `text`, geen `textHash`                         |
| Matching  | `severity`, `message` en `details` tellen niet mee         |
| Metingen  | We bewaren `axe_version`, `algorithm` en `config`          |

De tabellen en de regels voor het invullen staan in [datamodel.md](../datamodel.md).

## Waarom

- **`element` is `null` of volledig.** Een half ingevulde finding kan niet gematcht worden. Het type koppelt dit aan de regel: een paginabrede regel heeft nooit een element, een elementregel altijd.
- **Categorie in `RULES`.** Er is één bron, dus de categorie kan niet afwijken van de regel.
- **`text` in plaats van `textHash`.** Met een hash weet je alleen of tekst gelijk is, niet hoe sterk ze lijkt.
- **`severity`, `message` en `details` tellen niet mee.** Ze beschrijven het probleem, niet het element. Ze kunnen veranderen terwijl het om hetzelfde probleem gaat, bv. een andere contrastverhouding.
- **`axe_version`, `algorithm` en `config` bewaren.** Zo is elke meting te verklaren en te herhalen.

## Alternatieven

- **Losse, optionele velden voor het element:** eenvoudiger type, maar dan kan een finding half ingevuld zijn.
- **Categorie in elke finding:** handig bij het filteren, maar dubbele gegevens die kunnen verschillen.
- **`textHash`:** korter, maar niet bruikbaar om gelijkenis te meten.

## Gevolgen

- Een wijziging aan het contract raakt alle onderdelen. De typecheck toont waar code niet meer klopt.
- We bewaren tekst en HTML van vreemde sites. De frontend toont die altijd als tekst, nooit als HTML.
- Het type geldt niet in de database. Daar zijn aparte regels nodig (kaart #10).

# 2. Requirements

Dit hoofdstuk legt vast wat de scanner moet kunnen (user stories) en hoe goed hij dat moet doen (kwaliteitseisen). De basis is ons projectvoorstel V4.

## Voor wie?

| Rol             | Wat wil die persoon?                                                                 |
| --------------- | ------------------------------------------------------------------------------------ |
| Webontwikkelaar | Na een codewijziging snel zien of de pagina slechter geworden is                     |
| Beheerder       | De scanner aanbieden zonder dat iemand hem misbruikt om interne systemen te bereiken |

## Overzicht

| Nr.  | User story                                    | Prioriteit | Trello-kaart            |
| ---- | --------------------------------------------- | ---------- | ----------------------- |
| US1  | Een pagina scannen                            | Must       | #6, #11, #14            |
| US2  | Interne adressen blokkeren                    | Must       | #3                      |
| US3  | Toegankelijkheidsproblemen zien               | Must       | #7, #14                 |
| US4  | Securityproblemen zien                        | Must       | #8, #9, #14             |
| US5  | Begrijpen waarom een scan mislukt             | Must       | #6, #11, #14            |
| US6  | Vroegere scans terugvinden                    | Must       | #10, #11                |
| US7  | Twee scans vergelijken                        | Must       | #11, #14, #15, #16, #30 |
| US8  | Hetzelfde probleem herkennen na een wijziging | Must       | #16, #17, #18           |
| US9  | Weten hoe juist de detectie is                | Should     | #4, #12, #13            |
| US10 | Geen valse verschillen op echte pagina's      | Should     | #19                     |
| US11 | Zien hoe zeker een koppeling is               | Could      | #14, #16                |

## User stories

### US1: een pagina scannen

> Als webontwikkelaar wil ik één URL ingeven en laten scannen, zodat ik de tien controles niet zelf moet uitvoeren.

**Acceptatiecriteria**

- Een geldige http- of https-URL start een scan. Zonder protocol vult de applicatie `https://` aan.
- Een ongeldige URL wordt geweigerd met een melding, en er start geen scan.
- Een geslaagde scan heeft alle tien controles uitgevoerd.
- Na redirects toont het resultaat welke pagina echt gescand is.
- Loopt er al een scan van dezelfde URL, dan start er geen tweede.

### US2: interne adressen blokkeren

> Als beheerder wil ik dat de scanner geen interne adressen bezoekt, zodat niemand via onze server aan interne systemen kan.

**Acceptatiecriteria**

- Alleen http en https zijn toegelaten.
- Lokale, private en andere gereserveerde IP-adressen worden geblokkeerd, bijvoorbeeld `127.0.0.1` en `169.254.169.254`.
- De controle geldt ook voor redirects, voor bestanden die de pagina inlaadt en voor een domein dat tijdens de scan van IP-adres verandert.
- Elke URL uit onze vaste reeks kwaadaardige URL's wordt geblokkeerd.

### US3: toegankelijkheidsproblemen zien

> Als webontwikkelaar wil ik zien welke elementen een toegankelijkheidsregel overtreden, zodat ik weet wat ik in mijn code moet aanpassen.

**Acceptatiecriteria**

- De scan controleert precies vijf regels: `color-contrast`, `image-alt`, `label`, `button-name` en `document-title`.
- Elk probleem toont de regel, het WCAG-criterium, een uitleg en het element. Een ontbrekende paginatitel geldt voor de hele pagina en heeft geen element.
- Wat axe-core niet met zekerheid kan beoordelen, staat apart en telt niet als overtreding.
- De applicatie vermeldt dat vijf regels niet volstaan om een site WCAG-conform te noemen.

### US4: securityproblemen zien

> Als webontwikkelaar wil ik zien welke securityheaders ontbreken of fout staan en welke formulieren onveilig versturen, zodat ik mijn pagina beter kan beveiligen.

**Acceptatiecriteria**

De scan meldt een probleem als:

- de Content-Security-Policy ontbreekt of onveilige scripts toelaat (`unsafe-inline`, `unsafe-eval` of `*`);
- Strict-Transport-Security ontbreekt op een HTTPS-pagina, of een `max-age` korter dan één jaar heeft;
- er geen geldige `X-Frame-Options` is en ook geen `frame-ancestors` in de CSP;
- `X-Content-Type-Options` ontbreekt of een andere waarde heeft dan `nosniff`;
- een formulier of een knop in dat formulier gegevens naar een `http://`-adres stuurt.

Op een HTTP-pagina geeft een ontbrekende Strict-Transport-Security geen melding, want die header werkt alleen over HTTPS.

### US5: begrijpen waarom een scan mislukt

> Als webontwikkelaar wil ik een duidelijke melding krijgen als een scan mislukt, zodat ik weet of het aan mijn URL, mijn pagina of de scanner ligt.

**Acceptatiecriteria**

- Er is een aparte melding voor: te traag, domein niet gevonden, geblokkeerd adres en geen HTML-pagina.
- Een mislukte scan toont nooit "geen problemen gevonden".
- Een mislukte scan stopt de applicatie niet: een volgende scan werkt gewoon.

### US6: vroegere scans terugvinden

> Als webontwikkelaar wil ik de vroegere scans van een URL terugvinden, zodat ik kan kiezen met welke versie ik vergelijk.

**Acceptatiecriteria**

- Elke scan wordt bewaard met datum, status en gevonden problemen, ook na een herstart van de applicatie.
- Scans van dezelfde URL staan samen. `https://Example.com/a/` en `https://example.com/a#contact` tellen als dezelfde URL.
- `http` en `https` blijven aparte URL's, net als `www` en zonder `www`.

### US7: twee scans vergelijken

> Als webontwikkelaar wil ik twee scans van dezelfde URL vergelijken, zodat ik zie of mijn wijziging nieuwe problemen veroorzaakte.

**Acceptatiecriteria**

- Een probleem dat alleen in de nieuwe scan staat, is nieuw. Staat het alleen in de oude scan, dan is het opgelost. Staat het in beide, dan is het nog aanwezig.
- Elk probleem krijgt precies één status, en de tabel toont ze alle drie.
- Twee scans van een ongewijzigde pagina van onze testsite geven nul nieuwe en nul opgeloste problemen.
- Een mislukte of onvolledige scan kan niet vergeleken worden. Anders lijken alle problemen opgelost.

### US8: hetzelfde probleem herkennen na een wijziging

> Als webontwikkelaar wil ik dat een probleem herkend wordt als de HTML errond veranderd is, zodat ik geen valse meldingen moet nakijken.

**Acceptatiecriteria**

- Een knop zonder naam die in een extra `div` terechtkomt, blijft "nog aanwezig". Hij wordt niet als één opgelost en één nieuw probleem gemeld.
- Alleen problemen van dezelfde regel worden gekoppeld, en elk probleem aan hoogstens één ander.
- Op de testset haalt ons algoritme een hogere F1-score dan de baseline, én het geeft minder valse meldingen.

Dit is de kern van ons project. De meting staat in [results/matching.md](../results/matching.md).

### US9: weten hoe juist de detectie is

> Als webontwikkelaar wil ik weten hoe vaak de scanner een probleem mist of ten onrechte meldt, zodat ik weet hoeveel ik op een melding kan vertrouwen.

**Acceptatiecriteria**

- De scanner draait op alle pagina's van onze testsite en het resultaat wordt vergeleken met `expected.json`.
- Er is een tabel met precision en recall voor elk van de tien controles.
- Elke gemiste of onterechte melding krijgt een korte verklaring.

### US10: geen valse verschillen op echte pagina's

> Als webontwikkelaar wil ik dat een pagina zonder codewijziging geen verschillen geeft, zodat elke melding "nieuw" of "opgelost" iets betekent.

**Acceptatiecriteria**

- Vijf echte pagina's worden elk tien keer gescand, en elke scan wordt vergeleken met de vorige.
- We rapporteren het aandeel valse meldingen voor de baseline en voor ons algoritme.
- Dezelfde test op een statische pagina van onze testsite geeft nul verschillen.

### US11: zien hoe zeker een koppeling is

> Als webontwikkelaar wil ik bij een probleem dat "nog aanwezig" is de score van de koppeling zien, zodat ik een twijfelgeval zelf kan nakijken.

**Acceptatiecriteria**

- De vergelijkingstabel toont bij elk gekoppeld probleem een score tussen 0 en 1.
- Nieuwe en opgeloste problemen hebben geen score.

## Prioriteiten (MoSCoW)

| Prioriteit | Wat                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| Must       | US1 tot US8: één URL, tien controles, SSRF-bescherming, opslag en vergelijking. Dit is de MVP uit V4          |
| Should     | US9 en US10, en de vergelijking met pa11y, Lighthouse, MDN HTTP Observatory en securityheaders.com (#22, #23) |
| Could      | US11, en een verzorgde opmaak van de frontend                                                                 |
| Won't      | Meerdere pagina's crawlen, extra regels, gebruikersaccounts, trendgrafieken en uitgebreide rapporten          |

"Must" betekent: zonder dit is de MVP niet af. Het betekent niet dat alles al in het prototype van januari zit. Wat we dan tonen, staat in hoofdstuk 6.

## Kwaliteitseisen

| Nr. | Eis              | Hoe meten we dat?                                                                                                                          | Kaart       |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| K1  | Scantijd         | Een pagina laden stopt na 20 seconden, een volledige scan na 60 seconden                                                                   | #3, #6      |
| K2  | Veilige server   | Een vaste reeks van minstens 15 kwaadaardige URL's wordt volledig geblokkeerd. De test draait in de CI, nu met 41 URL's                    | #3          |
| K3  | Veilige weergave | HTML van een gescande site verschijnt altijd als tekst en wordt nooit uitgevoerd                                                           | #14         |
| K4  | Betrouwbaarheid  | Matching: hogere F1-score en minder valse meldingen dan de baseline. Detectie: precision en recall gekend voor elke controle               | #13, #18    |
| K5  | Privacy          | Er zijn geen accounts. Een URL met een gebruikersnaam of wachtwoord wordt geweigerd. Van een element bewaren we hoogstens 200 tekens tekst | #2, #3, #10 |
| K6  | Herhaalbaarheid  | Bij elke scan bewaren we de versie van axe-core, bij elke vergelijking het algoritme en de instellingen                                    | #10         |

Een bewaard HTML-fragment kan toevallig persoonsgegevens bevatten, omdat het van de gescande pagina komt. Hoofdstuk 4 bespreekt dat risico.

## Link met de learning outcomes

- **#behoefte-analyse:** elke story vertrekt van wat een ontwikkelaar of beheerder nodig heeft.
- **#vereisten volgen:** elke story heeft controleerbare criteria en een Trello-kaart.
- **#opdelen in deelproblemen:** scannen, beveiligen, bewaren en vergelijken zijn aparte stories.

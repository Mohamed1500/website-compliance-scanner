# 4. Security, privacy en ethiek

Onze tool opent URL's die een gebruiker kiest, en bewaart wat ze daar vindt. Dit hoofdstuk toont wat daarbij kan misgaan en wat we eraan doen. Stand: 24 december 2026.

## Waar zit het gevaar?

We zoeken de plaatsen waar iets binnenkomt dat we niet vertrouwen. In het schema van [hoofdstuk 3](03-architectuur.md) zijn dat er drie:

1. **De URL van de gebruiker.** Die kan naar een intern systeem wijzen.
2. **De pagina die we scannen.** Die kan doorverwijzen, blijven laden of kwaadaardige code bevatten.
3. **Onze publieke repo.** Alles wat we daar per ongeluk in zetten, is meteen leesbaar.

Vandaag draait de API alleen op onze eigen laptops, op `127.0.0.1`. Niemand anders kan ze bereiken. De maatregelen hieronder zijn nodig vóór we ze ooit online zetten.

## Dreigingen en maatregelen

Kans en impact zijn onze eigen inschatting voor een scanner die online staat, zonder maatregelen.

| Nr. | Dreiging                                                                     | Kans   | Impact | Maatregel                                                                                                     | Stand                                     |
| --- | ---------------------------------------------------------------------------- | ------ | ------ | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| D1  | **SSRF:** iemand laat onze server een intern adres openen                    | Hoog   | Hoog   | IP-controle vóór de scan en een proxy die elke verbinding controleert                                         | Klaar (#3)                                |
| D2  | **XSS:** HTML van een gescande site wordt uitgevoerd in onze webapp          | Middel | Hoog   | HTML-fragmenten altijd als tekst tonen, nooit via `dangerouslySetInnerHTML`                                   | Afgesproken (#14)                         |
| D3  | **Overbelasting van onze server** door veel of zware scans                   | Hoog   | Middel | 20 s om te laden, 60 s en 50 MB per scan, één scan tegelijk per URL, rate limit per IP                        | Limieten gebouwd (#3), rest gepland (#11) |
| D4  | **Misbruik tegen een ander:** onze scanner stuurt veel verkeer naar een site | Middel | Middel | Dezelfde rate limit, en we openen per scan één pagina zonder links te volgen                                  | Gepland (#11)                             |
| D5  | **Aanval op de browser:** een pagina misbruikt een lek in Chromium           | Laag   | Hoog   | Playwright up-to-date houden, nieuwe browser per scan, sandbox van Chromium aanzetten                         | Gebouwd (#6)                              |
| D6  | **Geheimen in de publieke repo**                                             | Middel | Hoog   | `.env` staat in `.gitignore`, `.env.example` heeft lege waarden, secret scanning en push protection op GitHub | In gebruik (#1)                           |

### SSRF in detail

SSRF (server-side request forgery) is ons grootste risico, omdat URL's openen net is wat onze tool doet. Zonder controle kan iemand `http://127.0.0.1` ingeven, of `http://169.254.169.254`, waar cloudservers hun geheime gegevens aanbieden. OWASP beschrijft deze aanval en de verdediging [1].

| Omweg van een aanvaller                               | Ons antwoord                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| Een andere schrijfwijze, zoals `http://2130706433/`   | We zetten de URL eerst om en controleren dan het echte IP           |
| Een publieke site die doorverwijst naar een intern IP | De proxy controleert elke stap van de redirect                      |
| Een domein dat na de controle van IP verandert        | De proxy verbindt met precies het IP dat hij controleerde           |
| Verkeer dat de proxy omzeilt                          | WebRTC, service workers en de uitzondering voor localhost staan uit |

We testten dit met een vaste reeks van 41 URL's, en met een aanvalspagina in twee echte browsers. Zonder beveiliging bereikte die pagina een interne server, met beveiliging niet. De test vond ook een fout van onszelf: WebRTC ging eerst nog langs de proxy. Dat is opgelost.

### Wat overblijft

Geen enkele maatregel is volledig. Dit weten we en aanvaarden we voorlopig:

- De limiet van 50 MB telt gecomprimeerde gegevens. Uitgepakt kan een pagina veel groter zijn.
- De proxy kent het publieke IP van onze eigen server niet. Zetten we de tool online, dan hoort er ook een firewall bij.
- Er is geen limiet op het totale aantal scans tegelijk. Die voegen we best toe in #11.

## Privacy

De AVG (GDPR) geldt zodra we persoonsgegevens verwerken: gegevens over een persoon die je kan herkennen. We zoeken die niet, maar ze kunnen wel op een gescande pagina staan.

| Wat bewaren we?                          | Kan er iets persoonlijks in staan?                  | Wat doen we?                                                                                                 |
| ---------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| De URL                                   | Ja, bijvoorbeeld een e-mailadres of code na het `?` | Een URL met gebruikersnaam of wachtwoord weigeren we. De rest van de URL bewaren we wel                      |
| Tekst en attributen van een fout element | Ja, bijvoorbeeld een naam op een knop               | Hoogstens 200 tekens per waarde, en van URL's in attributen zonder het deel na `?` en `#`                    |
| Een HTML-fragment van dat element        | Ja, om dezelfde reden                               | Alleen van elementen met een fout, nooit de hele pagina                                                      |
| Gegevens van onze gebruiker              | Nee                                                 | Geen accounts, geen namen en geen tracking. Het IP voor de rate limit houden we alleen in het geheugen (#11) |

We volgen twee principes uit artikel 5 van de AVG [2]:

- **Minimale gegevensverwerking:** we bewaren alleen wat nodig is om een probleem te tonen en terug te vinden in een volgende scan.
- **Opslagbeperking:** verwijder je een URL, dan verdwijnen ook de scans en findings ervan ([datamodel](../datamodel.md)).

**Nog te beslissen met het team:**

1. **Een bewaartermijn.** Voorstel: scans ouder dan 90 dagen verwijderen zodra de tool online staat.
2. **Een maximumlengte voor het HTML-fragment.** Voorstel: 500 tekens. De scanner gebruikt die grens al, het team moet ze nog bevestigen. In het fragment staan URL's nog volledig, dus ook met het deel na het `?`.

## Ethiek

**Mogen we elke site scannen?** Technisch kan het, maar we kiezen voor duidelijke grenzen:

- **We scannen alleen sites waarvoor dat mag:** onze eigen testsite, een eigen site of een site waarvan de eigenaar akkoord is. In #14 zetten we dat bij het invoerveld.
- **We kijken alleen.** De scanner opent één pagina zoals een gewone bezoeker en leest de HTML en headers. Hij vult geen formulieren in, probeert geen wachtwoorden en valt niets aan.
- **We gaan rustig te werk.** Bij de stabiliteitstest (#19) scannen we vijf echte pagina's elk tien keer, na elkaar en met een pauze ertussen.
- **We respecteren `robots.txt` bij die test.** Dat bestand geeft geen toestemming en is geen beveiliging [3], maar het toont wel wat de eigenaar wil. Staat de pagina erin als verboden, dan kiezen we een andere.

**Wat doet ons resultaat met mensen?**

- **Positief:** fouten sneller vinden helpt mensen die een schermlezer gebruiken of slecht zien, en maakt sites veiliger.
- **Risico op vals vertrouwen:** "geen problemen gevonden" betekent niet dat een site toegankelijk of veilig is. We controleren maar tien punten, en de webapp moet dat vermelden (US3 in [hoofdstuk 2](02-requirements.md)).
- **Risico op misbruik:** een lijst van ontbrekende headers kan ook een aanvaller helpen. Die headers zijn al voor iedereen zichtbaar, maar we publiceren geen resultaten van sites van anderen.

## Link met de learning outcomes

- **#bedreigingen proactief inschatten:** dreigingen gezocht voor de scanner klaar was, en de belangrijkste getest met echte aanvallen.
- **#GDPR & privacy:** per gegeven bekeken of het nodig is en wat erin kan staan.
- **#impact van ICT-oplossingen:** ook gekeken naar vals vertrouwen, misbruik en de site die we scannen.

## Bronnen

1. OWASP. [Server-Side Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).
2. Europese Unie. [Verordening (EU) 2016/679, artikel 5](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=nl).
3. IETF (2022). [RFC 9309: Robots Exclusion Protocol](https://www.rfc-editor.org/rfc/rfc9309.html).

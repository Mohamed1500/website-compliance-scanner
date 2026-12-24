# 1. Probleem, doelgroep en bestaande tools

Dit hoofdstuk legt uit waarom we de scanner bouwen, voor wie, wat er al bestaat en wat wij anders doen. De basis is ons projectvoorstel V4. De bronnen zijn geraadpleegd op 23 december 2026.

## Het probleem

Veel webpagina's hebben fouten die een tool automatisch kan vinden. WebAIM onderzocht in februari 2026 een miljoen startpagina's: 95,9% had minstens één toegankelijkheidsfout, tegenover 94,8% een jaar eerder [1]. Ook securityheaders ontbreken vaak: maar 21,9% van de sites heeft een Content-Security-Policy [2].

Eén keer scannen lost dat niet op, want een site verandert voortdurend. Een ontwikkelaar past een knop aan en vergeet de toegankelijke naam, of een header verdwijnt bij een nieuwe serverconfiguratie. De pagina ziet er nog hetzelfde uit, dus niemand merkt het meteen. Zo'n verslechtering na een wijziging heet een **regressie**.

Wie opnieuw scant, krijgt opnieuw een lijst. Daarin staan oude en nieuwe problemen door elkaar. De ontwikkelaar wil maar één ding weten: **wat heeft mijn wijziging veroorzaakt?** Daarvoor moet een tool hetzelfde probleem in twee scans herkennen, ook als de HTML errond veranderd is. Lukt dat niet, dan krijgt hij valse meldingen en vertrouwt hij de vergelijking niet meer.

### Hoe vaak komen onze controles voor?

| Controle                  | Cijfer                                                        | Bron |
| ------------------------- | ------------------------------------------------------------- | ---- |
| `color-contrast`          | 83,9% van de startpagina's heeft tekst met te weinig contrast | [1]  |
| `image-alt`               | 53,1% heeft afbeeldingen zonder alternatieve tekst            | [1]  |
| `label`                   | 51% heeft invoervelden zonder label                           | [1]  |
| `button-name`             | 30,6% heeft lege knoppen                                      | [1]  |
| Content-Security-Policy   | 21,9% van de sites heeft er een                               | [2]  |
| Strict-Transport-Security | 36% van de mobiele pagina's heeft de header                   | [2]  |
| X-Content-Type-Options    | Bijna 50% heeft de header                                     | [2]  |

WebAIM meet met WAVE en niet met axe-core. De cijfers tonen dus hoe vaak dit soort fouten voorkomt, niet wat onze scanner zou vinden. Voor `document-title`, clickjacking en onveilige formulieren geven we geen cijfer.

### Waarom nu?

Sinds 28 juni 2025 geldt de European Accessibility Act. Die verplicht onder meer webshops en bankdiensten om toegankelijk te zijn, met uitzonderingen en overgangsregels. De Europese norm erachter steunt op WCAG 2.1 niveau AA [3]. Onze vijf regels zijn daar maar een klein deel van: wie erop slaagt, voldoet nog niet aan de wet.

## Doelgroep

| Wie?                                                   | Welk probleem?                                                          | Wat lossen wij op?                                            |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| **Webontwikkelaar in een klein team** (hoofddoelgroep) | Heeft geen aparte tester en weinig tijd om lange lijsten te vergelijken | Toont na een wijziging wat nieuw, opgelost of nog aanwezig is |
| **Beheerder** van de scanner                           | Wil de tool aanbieden zonder dat iemand er interne systemen mee bereikt | Blokkeert interne adressen (SSRF-bescherming)                 |

Dit zijn dezelfde twee rollen als in [hoofdstuk 2](02-requirements.md). Een student of een tester gebruikt de scanner op dezelfde manier als de webontwikkelaar en krijgt daarom geen aparte rol.

**Voorbeeld.** Sara onderhoudt alleen de webshop van een klein bedrijf. Ze zet een extra div rond de knoppen en scant opnieuw. Ze wil zien dat er niets bijgekomen is, en geen acht "nieuwe" problemen die er vorige week ook al waren.

**Beperking.** We hebben geen ontwikkelaars geïnterviewd. De doelgroep is een onderbouwde aanname, geen resultaat van gebruikersonderzoek.

## Bestaande tools

### Tools die één pagina controleren

| Tool                 | Wat doet ze?                                                       | Wat mist ze voor ons probleem?                                                                   |
| -------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| axe DevTools         | Toegankelijkheid in de browser, met axe-core                       | De gratis versie test pagina per pagina [4]. Vergelijken zit in een ander product, zie hieronder |
| Lighthouse           | Toegankelijkheid (met axe-core), snelheid en enkele headers        | Eén rapport per keer. CSP, HSTS en clickjacking tellen niet mee in de score [5]                  |
| WAVE                 | Toont toegankelijkheidsfouten op de pagina zelf                    | Opvolgen in de tijd kan via Pope Tech, een betalend product [6]                                  |
| pa11y                | Toegankelijkheid via de terminal, met HTML_CodeSniffer of axe-core | Geeft een lijst per scan. Pa11y Dashboard toont aantallen in een grafiek [7]                     |
| MDN HTTP Observatory | Controleert securityheaders en geeft een score                     | Bewaart vroegere scans [8], maar controleert geen toegankelijkheid                               |
| securityheaders.com  | Geeft een cijfer voor de securityheaders                           | Controleert geen toegankelijkheid. In de documentatie vonden we geen vergelijking van scans [9]  |

### Tools die scans wel vergelijken

Regressies tonen is niet nieuw. Deze tools doen het al. Het verschil zit in **hoe ze hetzelfde probleem herkennen**.

| Tool                  | Hoe herkent ze hetzelfde probleem?                                                | Gevolg                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Axe Developer Hub     | Regel, selector en URL moeten gelijk zijn [10]                                    | Verandert de selector, dan lijkt het probleem nieuw. Dat staat in hun eigen documentatie                         |
| Lighthouse CI         | Het DOM-pad moet gelijk zijn [11]                                                 | Een extra div geeft één verdwenen en één nieuw probleem (zelf getest, zie hieronder)                             |
| Cypress Accessibility | Vaste attributen zoals `data-cy`, daarna `id`, `name` en andere signalen [12]     | Wisselende class-namen kunnen valse verschillen geven. De gebruiker moet die zelf uitfilteren [13]               |
| Siteimprove           | Een combinatie van structuur, plaats in de DOM en omliggende inhoud [14]          | Lijkt het meest op onze aanpak, maar de exacte methode is niet openbaar. Kleine wijzigingen kunnen nog fout gaan |
| BrowserStack          | Toont nieuwe, gebleven en opgeloste problemen, maar legt de methode niet uit [15] | We kunnen niet nagaan hoe goed het werkt                                                                         |

De methode van Axe Developer Hub is bijna onze **baseline**: twee problemen horen samen als regel en selector gelijk zijn. We vergelijken ons algoritme dus met een aanpak die in de praktijk gebruikt wordt.

**Onze test met Lighthouse CI.** We scanden een pagina met één knop zonder naam (Lighthouse 13.9.1). Daarna zetten we een div rond die knop en scanden we opnieuw. De vergelijkingscode van Lighthouse CI (`@lhci/utils` 0.18.0) meldde één verwijderd en één toegevoegd probleem, terwijl het om dezelfde knop gaat. Dit is één voorbeeld, geen volledige meting.

## Onze meerwaarde

1. We tonen per probleem of het nieuw, opgelost of nog aanwezig is, voor toegankelijkheid én security in één overzicht.
2. We herkennen een probleem aan meerdere kenmerken samen, zodat het ook na een wijziging in de HTML herkend wordt.
3. We meten hoe betrouwbaar dat is en maken de methode, de testset en de fouten openbaar.

Punt 1 is het doel van de MVP: de matching en de vijf toegankelijkheidsregels werken al, de securitychecks en de webapp nog niet. De stand staat in [hoofdstuk 6](06-prototype-en-planning.md).

Vooral het derde punt onderscheidt ons: bij de tools hierboven vonden we geen cijfers over hoe vaak de vergelijking fout gaat. Bij ons daalt het aandeel vals nieuwe problemen op onze testset van 29,4% met de baseline naar 1,7%. [Hoofdstuk 5](05-onderzoek-en-evaluatie.md) legt uit hoe we dat maten en waarom het geen belofte is voor echte sites.

### Wat we niet beweren

- **We vervangen deze tools niet.** Ze controleren veel meer dan onze tien regels.
- **We zijn niet de eersten die scans vergelijken.** Onze bijdrage is een open en gemeten manier om problemen te koppelen.
- **Een scan zonder fouten betekent niet dat een pagina toegankelijk of veilig is.** Automatische tools vinden niet alles [1].

## Link met de learning outcomes

- **#behoefte-analyse:** we vertrekken van één concrete vraag van een ontwikkelaar, en zeggen erbij wat nog een aanname is.
- **#kent de nieuwste ontwikkelingen:** cijfers uit 2025 en 2026, recente wetgeving, en de werking van bestaande tools nagekeken in hun documentatie en code.
- **#waardecreatie:** we tonen wat bestaande tools al doen, waar ze tekortschieten en wat wij toevoegen.

## Bronnen

1. WebAIM (2026). [The WebAIM Million](https://webaim.org/projects/million/).
2. HTTP Archive (2025). [Web Almanac 2025, Security](https://almanac.httparchive.org/en/2025/security).
3. Inter, Vlaamse overheid. [EU-richtlijn 2019/882 voor B2C](https://www.vlaanderen.be/inter/overheden-en-professionelen/werken-aan-digitale-toegankelijkheid/eu-richtlijn-2019-882-voor-b2c-eaa).
4. Deque. [Axe DevTools plans](https://www.deque.com/axe/devtools/pricing/).
5. Google. [Lighthouse accessibility score](https://developer.chrome.com/docs/lighthouse/accessibility/scoring) en [default-config.js](https://github.com/GoogleChrome/lighthouse/blob/main/core/config/default-config.js) (gewicht 0 voor `csp-xss`, `has-hsts` en `clickjacking-mitigation`).
6. WebAIM. [Site-wide WAVE Tools](https://wave.webaim.org/sitewide).
7. [pa11y](https://github.com/pa11y/pa11y) en Lullabot, [Monitoring Web Accessibility Compliance With Pa11y Dashboard](https://www.lullabot.com/articles/monitoring-web-accessibility-compliance-with-pa11y-dashboard).
8. MDN. [HTTP Observatory FAQ](https://developer.mozilla.org/en-US/observatory/docs/faq) en [scoring](https://github.com/mozilla/http-observatory/blob/main/httpobs/docs/scoring.md).
9. Security Headers. [About](https://securityheaders.com/about/) en [FAQ](https://securityheaders.com/faq/).
10. Deque. [Axe Developer Hub, Frequently Asked Questions](https://docs.deque.com/developer-hub/2/en/dh-questions).
11. Google. [Lighthouse CI, audit-diff-finder.js](https://github.com/GoogleChrome/lighthouse-ci/blob/main/packages/utils/src/audit-diff-finder.js).
12. Cypress. [Element identification](https://docs.cypress.io/accessibility/core-concepts/element-identification).
13. Cypress. [Catch accessibility regressions](https://docs.cypress.io/accessibility/guides/detect-changes).
14. Siteimprove. [Why do reviewed issues sometimes reappear?](https://help.siteimprove.com/support/solutions/articles/80001177552-why-do-reviewed-issues-sometimes-reappear-).
15. BrowserStack. [Compare reports](https://browserstack.com/docs/accessibility/accessibility-testing-dashboard/compare-reports).

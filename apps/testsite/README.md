# Testsite

Een kleine webserver met pagina's waarvan we vooraf weten wat er fout is. Zo controleren we of de scanner juist werkt. De fouten zelf staan in `expected.json`, met uitleg in [NOTITIES.md](NOTITIES.md).

## Starten

Eerst één keer `pnpm install`, daarna vanuit de hoofdmap:

```
pnpm --filter @wcs/testsite dev
```

De testsite staat dan op http://localhost:4000. `pnpm dev` start hem ook, samen met de API en de frontend.

## URL's

| URL                 | Wat krijg je?                                                               |
| ------------------- | --------------------------------------------------------------------------- |
| `/pages/label.html` | Een testpagina uit de map `pages`, zonder securityheaders                   |
| `/pages/demo.html`  | Pagina voor de demo. Deze mag je wijzigen, ze staat niet in `expected.json` |
| `/headers`          | Een lege pagina met precies de securityheaders die je zelf kiest            |
| `/redirect?to=…`    | Een omleiding (302) naar een pad of een http(s)-URL                         |

### `/headers`

| Parameter | Waarde       | Header in het antwoord                                                                         |
| --------- | ------------ | ---------------------------------------------------------------------------------------------- |
| `csp`     | `strict`     | `Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'`              |
|           | `unsafe`     | `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'` |
| `hsts`    | `on`         | `Strict-Transport-Security: max-age=31536000; includeSubDomains`                               |
| `xfo`     | `deny`       | `X-Frame-Options: DENY`                                                                        |
|           | `sameorigin` | `X-Frame-Options: SAMEORIGIN`                                                                  |
| `nosniff` | `on`         | `X-Content-Type-Options: nosniff`                                                              |

Met `none` (bij `csp` en `xfo`) of `off` (bij `hsts` en `nosniff`) komt de header er niet. Dat is ook zo als je de parameter weglaat. Een onbekende parameter of waarde geeft een 400, zodat een typfout opvalt.

Voorbeeld: http://localhost:4000/headers?csp=none&hsts=on&xfo=deny&nosniff=off

## Goed om te weten

- **HSTS over http.** De testsite draait op `http://`, en daar negeert een browser HSTS. De header zit wel in het antwoord, dus de parser kan hem lezen.
- **Geen `frame-ancestors` in de CSP.** Dat telt ook als bescherming tegen clickjacking. Zonder `frame-ancestors` hangt clickjacking alleen af van `xfo`.
- **`/redirect` is bewust onveilig.** Hij stuurt ook door naar interne adressen, om de SSRF-beveiliging te testen. De server luistert daarom alleen op `127.0.0.1`. Zet hem niet zo online.

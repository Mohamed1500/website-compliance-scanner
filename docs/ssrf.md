# SSRF-beveiliging

Trello #3. Code: `packages/security/src/ssrf`.

## Het probleem

Een gebruiker kiest welke URL onze server opent. Zonder controle kan die gebruiker onze server gebruiken om interne systemen te bereiken, zoals `localhost`, het interne netwerk of de metadata van een cloudserver (`169.254.169.254`). Dat heet server-side request forgery (SSRF).

## Twee controles

1. **Vóór de scan:** `assertScannableUrl` controleert protocol, poort, inloggegevens in de URL en alle IP-adressen van de host.
2. **Tijdens de scan:** de browser stuurt al zijn verkeer door onze proxy (`startFilteringProxy`). Die herhaalt de controle bij elke verbinding.

De eerste controle geeft de gebruiker snel een antwoord. De tweede is de echte grens: een pagina kan na de eerste controle nog doorverwijzen of zelf andere adressen laden.

## Aanvallen en ons antwoord

| Aanval                                                         | Antwoord                                                                                                             |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Andere schrijfwijze, bv. `http://2130706433/`                  | `new URL` zet die om naar `127.0.0.1`, pas daarna controleren we                                                     |
| Hostnaam die naar een intern IP wijst                          | We controleren alle IP-adressen. Eén intern adres is genoeg om te weigeren                                           |
| Publieke site die doorverwijst naar een intern adres           | De redirect is een nieuwe verbinding en gaat opnieuw door de proxy                                                   |
| DNS-rebinding: eerst een publiek IP, daarna een intern         | De proxy zoekt één keer op en verbindt met precies dat gecontroleerde IP                                             |
| Afbeelding, iframe, `fetch` of WebSocket naar een intern adres | Gaat ook door de proxy                                                                                               |
| Verkeer langs de proxy om                                      | `safeLaunchOptions` sluit de uitzondering voor localhost en WebRTC, `SAFE_CONTEXT_OPTIONS` blokkeert service workers |
| Eindeloze of enorme pagina                                     | Limieten in `SCAN_LIMITS`: 20 s navigatie, 60 s en 50 MB per scan                                                    |

## Gebruik in de scan-engine (#6)

```ts
const url = await assertScannableUrl(input, { allowedTestsite });
const proxy = await startFilteringProxy({ allowedTestsite });
try {
  const browser = await chromium.launch(safeLaunchOptions(proxy));
  try {
    const context = await browser.newContext(SAFE_CONTEXT_OPTIONS);
    const page = await context.newPage();
    await page.goto(url.href, { timeout: SCAN_LIMITS.navigationMs });
    // axe-core en de andere controles
  } finally {
    await browser.close();
  }
} finally {
  await proxy.close();
}
```

- `allowedTestsite` komt uit `testsiteFromEnv()`. Lees die één keer bij het opstarten: in productie stopt de server dan meteen als `SSRF_ALLOW_TESTSITE` ingesteld is.
- Maak per scan een nieuwe proxy en een nieuwe browser.
- Bij een geweigerde verbinding mislukt `page.goto`. `proxy.refused` toont welke hosts geweigerd zijn en `proxy.stoppedBy` of een limiet bereikt is.
- Na 60 seconden verbreekt de proxy het netwerk. De engine moet zelf ook de browser sluiten, want een pagina kan zonder netwerk blijven rekenen.

## Wat dit niet oplost

- De limiet van 50 MB telt gecomprimeerde bytes. Een kleine download kan in de browser veel groter worden.
- Het publieke IP van onze eigen server is niet geblokkeerd. Zet bij een echte installatie ook een firewall rond de scanner.
- De rate limit op `POST /scans` komt in #11, samen met die route.

import {
  assertScannableUrl,
  type FilteringProxy,
  type ProxyOptions,
  SAFE_CONTEXT_OPTIONS,
  SCAN_LIMITS,
  safeLaunchOptions,
  startFilteringProxy,
} from '@wcs/security';
import type { ScanErrorCode } from '@wcs/shared';
import { type Browser, chromium, type Page, type Request, type Response } from 'playwright';
import { ScanFailure, toErrorCode } from './failure.ts';

export interface ScanOptions extends Omit<ProxyOptions, 'maxDurationMs'> {
  navigationMs?: number;
  totalMs?: number;
}

/** Wat elke controle (#7, #8 en #9) krijgt: de geladen pagina en het antwoord van de server. */
export interface LoadedPage {
  page: Page;
  /** Het antwoord na alle redirects. Bevat de headers voor #8. */
  response: Response;
  finalUrl: string;
  httpStatus: number;
}

interface PageInfo {
  /** Na redirects. `null` als er geen antwoord kwam. */
  finalUrl: string | null;
  httpStatus: number | null;
}

export type ScanResult<T> =
  | { ok: true; finalUrl: string; httpStatus: number; value: T }
  /** `cause` is voor onze logs, niet voor de gebruiker. */
  | (PageInfo & { ok: false; errorCode: ScanErrorCode; cause: unknown });

/** Vast, want een site kan per browserversie iets anders sturen. De naam toont eerlijk wie we zijn. */
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 WebsiteComplianceScanner/1.0';

/** Zo lang moet de pagina na het laden rustig blijven. Vangt redirects op die JavaScript uitvoert. */
const SETTLE_MS = 500;

/**
 * Opent een URL in een nieuwe, afgeschermde browser, voert `check` uit en ruimt alles op.
 * Gooit nooit een fout: een mislukte scan is een gewoon resultaat met een foutcode.
 * `url` moet een protocol hebben; `https://` aanvullen gebeurt in de API.
 */
export async function scanPage<T>(
  url: string,
  check: (loaded: LoadedPage) => Promise<T>,
  options: ScanOptions = {},
): Promise<ScanResult<T>> {
  const {
    navigationMs = SCAN_LIMITS.navigationMs,
    totalMs = SCAN_LIMITS.totalMs,
    ...proxyOptions
  } = options;
  const info: PageInfo = { finalUrl: null, httpStatus: null };
  let documentUrl: string | null = null;
  let proxy: FilteringProxy | undefined;
  let browser: Browser | undefined;
  let finished = false;

  async function run(): Promise<ScanResult<T>> {
    const target = await assertScannableUrl(url, options);
    documentUrl = target.href;
    proxy = await startFilteringProxy({ ...proxyOptions, maxDurationMs: totalMs });
    if (finished) await proxy.close();
    browser = await chromium.launch({
      ...safeLaunchOptions(proxy),
      // Playwright zet de sandbox van Chromium standaard uit. Wij openen vreemde sites.
      chromiumSandbox: true,
      // Zonder CHROMIUM_PATH gebruikt Playwright de browser van `playwright install chromium`
      executablePath: process.env.CHROMIUM_PATH || undefined,
    });
    // De tijd kan verstreken zijn terwijl de browser nog startte
    if (finished) await browser.close();

    const context = await browser.newContext({
      ...SAFE_CONTEXT_OPTIONS,
      // Vast, zodat twee scans van dezelfde pagina hetzelfde zien
      viewport: { width: 1280, height: 800 },
      userAgent: USER_AGENT,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();

    let navigations = 0;
    let response: Response | undefined;
    const isDocument = (request: Request) =>
      request.isNavigationRequest() && request.frame() === page.mainFrame();
    page.on('request', (request) => {
      if (!isDocument(request)) return;
      navigations++;
      documentUrl = request.url();
    });
    page.on('response', (received) => {
      if (!isDocument(received.request())) return;
      response = received;
      info.finalUrl = received.url();
      info.httpStatus = received.status();
    });

    await load(page, target.href, navigationMs, () => navigations);
    if (!response) throw new ScanFailure('internal', 'Geen antwoord ontvangen');
    await assertHtml(page, response);
    assertComplete(proxy);

    const before = navigations;
    const loaded = {
      page,
      response,
      finalUrl: response.url(),
      httpStatus: response.status(),
    };
    const value = await check(loaded);

    // Een halve scan zou bij een vergelijking problemen onterecht als opgelost tonen
    assertComplete(proxy);
    if (navigations !== before) {
      throw new ScanFailure('internal', 'De pagina veranderde tijdens de controles');
    }
    return { ok: true, finalUrl: loaded.finalUrl, httpStatus: loaded.httpStatus, value };
  }

  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ScanFailure('timeout', `Scan duurde langer dan ${totalMs} ms`)),
      totalMs,
    );
  });

  try {
    return await Promise.race([run(), deadline]);
  } catch (cause) {
    return { ok: false, ...info, errorCode: toErrorCode(cause, { proxy, documentUrl }), cause };
  } finally {
    finished = true;
    clearTimeout(timer);
    await browser?.close().catch(() => {});
    await proxy?.close();
  }
}

/** Laadt de pagina en volgt ook redirects die pas na het laden komen. */
async function load(
  page: Page,
  url: string,
  timeoutMs: number,
  navigations: () => number,
): Promise<void> {
  const end = Date.now() + timeoutMs;
  // Nooit 0: dat betekent bij Playwright "geen limiet"
  const remaining = () => Math.max(1, end - Date.now());

  try {
    await page.goto(url, { waitUntil: 'load', timeout: remaining() });
  } catch (error) {
    // De pagina stuurde zelf door voor ze klaar was. Dan wachten we op de nieuwe pagina.
    if (!(error instanceof Error && /interrupted by another navigation/.test(error.message))) {
      throw error;
    }
  }

  let seen: number;
  do {
    seen = navigations();
    await page.waitForLoadState('load', { timeout: remaining() });
    await page.waitForTimeout(SETTLE_MS);
    if (Date.now() > end) throw new ScanFailure('timeout', 'De pagina blijft doorsturen');
  } while (navigations() !== seen);

  // Een redirect vanuit JavaScript die mislukt, geeft geen fout maar een foutpagina van Chromium
  if (page.url().startsWith('chrome-error:')) {
    throw new Error('net::ERR_FAILED na een redirect vanuit de pagina');
  }
}

async function assertHtml(page: Page, response: Response): Promise<void> {
  if (response.status() >= 400) {
    throw new ScanFailure('http-error', `De server antwoordde met ${response.status()}`);
  }
  // Zonder header raadt Chromium het type zelf
  const type =
    (await response.headerValue('content-type')) ?? (await page.evaluate('document.contentType'));
  if (!/^\s*(text\/html|application\/xhtml\+xml)\s*(;|$)/i.test(String(type))) {
    throw new ScanFailure('not-html', `Geen HTML-pagina maar ${type}`);
  }
}

function assertComplete(proxy: FilteringProxy): void {
  if (proxy.stoppedBy) throw new ScanFailure('timeout', `Limiet bereikt: ${proxy.stoppedBy}`);
}

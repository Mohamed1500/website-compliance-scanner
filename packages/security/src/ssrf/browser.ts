import type { FilteringProxy } from './proxy.ts';

/** Voor `chromium.launch(...)`. Zonder deze opties kan verkeer langs de proxy gaan. */
export function safeLaunchOptions(proxy: Pick<FilteringProxy, 'server'>) {
  return {
    // Chromium stuurt localhost standaard niet door de proxy. `<-loopback>` zet dat uit.
    proxy: { server: proxy.server, bypass: '<-loopback>' },
    // WebRTC gebruikt UDP en dat gaat niet door een HTTP-proxy. Beide zijn nodig: Chrome luistert
    // naar de eerste, de headless shell van Playwright naar de tweede.
    args: [
      '--webrtc-ip-handling-policy=disable_non_proxied_udp',
      '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
    ],
  };
}

/** Voor `browser.newContext(...)`. */
export const SAFE_CONTEXT_OPTIONS = {
  serviceWorkers: 'block',
  acceptDownloads: false,
} as const;

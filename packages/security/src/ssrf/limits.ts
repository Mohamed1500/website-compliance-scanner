export const SCAN_LIMITS = {
  /** Voor `page.goto`. */
  navigationMs: 20_000,
  /** Voor de hele scan. De proxy verbreekt daarna alle verbindingen. */
  totalMs: 60_000,
  /** Alle antwoorden van één scan samen, zoals ze over het netwerk komen. */
  totalBytes: 50 * 1024 * 1024,
} as const;

// Vergelijkt twee bewaarde scans. Gebruik: pnpm compare, of pnpm compare <oud.json> <nieuw.json>
import { compareScans } from './compare.ts';
import { formatComparison } from './print.ts';
import { byDate, lastTwoScans, loadScan, type SavedScan } from './store.ts';

const files = process.argv.slice(2);

if (files.length !== 0 && files.length !== 2) {
  console.log(`Gebruik:
  pnpm compare                          de laatste twee scans van de pagina die je het laatst scande
  pnpm compare <oud.json> <nieuw.json>  twee bestanden uit de map scans`);
} else {
  try {
    const [oud, nieuw] =
      files.length === 2
        ? // De datum bepaalt wat oud is, niet de volgorde waarin je ze typt
          (files.map(loadScan).sort(byDate) as [SavedScan, SavedScan])
        : lastTwoScans();
    console.log(formatComparison(oud, nieuw, compareScans(oud, nieuw)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

// Meet de baseline en het eigen algoritme en schrijft docs/results/matching.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { laadMeetparen } from './meetparen.ts';
import { maakRapport, RAPPORT_BESTAND } from './rapport.ts';

const rapport = maakRapport(laadMeetparen());
mkdirSync(new URL('.', RAPPORT_BESTAND), { recursive: true });
writeFileSync(RAPPORT_BESTAND, rapport);
console.log(rapport);

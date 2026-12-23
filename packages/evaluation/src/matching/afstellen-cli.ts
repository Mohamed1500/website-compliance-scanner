// Zoekt de beste gewichten en drempel op de afstelset. Zet het resultaat zelf in
// packages/matching/src/config.ts. De testset gebruiken we hier nooit.
import { DEFAULT_CONFIG } from '@wcs/matching';
import { meetDrempels, stelAf } from './afstellen.ts';
import { laadMeetparen } from './meetparen.ts';
import { berekenCijfers } from './meten.ts';

const afstelset = laadMeetparen().filter((paar) => paar.deel === 'afstelset');
const { config, telling, drempels } = stelAf(afstelset);

console.log('Beste instelling op de afstelset:', config);
console.log('Even goede drempels:', drempels.join(', '));
console.log(telling, berekenCijfers(telling));
console.log('\nF1 per drempel, met deze gewichten en met de huidige in config.ts:');
const huidig = meetDrempels(DEFAULT_CONFIG.weights, afstelset);
console.table(
  meetDrempels(config.weights, afstelset).map((rij, i) => ({
    drempel: rij.drempel,
    beste: berekenCijfers(rij.telling).f1.toFixed(3),
    huidige: huidig[i] && berekenCijfers(huidig[i].telling).f1.toFixed(3),
  })),
);

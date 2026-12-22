import type { ElementRuleId } from '@wcs/shared';
import { domPath } from './dom-path.ts';
import { MUTATIES, type Mutatie, type MutatieNaam } from './mutaties.ts';
import { type Deel, laadPagina, PAGINAS } from './paginas.ts';

/** Wat er met één probleem hoort te gebeuren. De paden hebben de vorm van `Finding.element.domPath`. */
export interface VerwachteKoppeling {
  ruleId: ElementRuleId;
  /** `null` betekent: het probleem is nieuw. */
  oud: string | null;
  /** `null` betekent: het probleem is opgelost. */
  nieuw: string | null;
}

export interface Paar {
  /** Bv. `webwinkel--extra-div`. */
  naam: string;
  pagina: string;
  mutatie: MutatieNaam;
  deel: Deel;
  oudeHtml: string;
  nieuweHtml: string;
  verwacht: VerwachteKoppeling[];
}

/** Maakt alle paren. Er zit geen toeval in, dus elke keer komt er hetzelfde uit. */
export function maakMutatieset(): Paar[] {
  const paren: Paar[] = [];
  for (const [pagina, deel] of Object.entries(PAGINAS)) {
    for (const [mutatie, wijzig] of Object.entries(MUTATIES) as [MutatieNaam, Mutatie][]) {
      const paar = maakPaar(pagina, wijzig);
      if (paar) paren.push({ naam: `${pagina}--${mutatie}`, pagina, mutatie, deel, ...paar });
    }
  }
  return paren;
}

function maakPaar(naam: string, wijzig: Mutatie) {
  const pagina = laadPagina(naam);
  const oudeHtml = pagina.dom.serialize();
  const oudePaden = new Map(pagina.fouten.map(({ element }) => [element, domPath(element)]));

  if (!wijzig(pagina)) return null;

  // We volgen het element zelf, niet zijn selector. Zo staat de juiste koppeling altijd vast.
  const verwacht = pagina.fouten.map(({ ruleId, element }) => ({
    ruleId,
    oud: oudePaden.get(element) ?? null,
    nieuw: element.isConnected ? domPath(element) : null,
  }));
  return { oudeHtml, nieuweHtml: pagina.dom.serialize(), verwacht };
}

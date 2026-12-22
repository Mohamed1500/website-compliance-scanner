import type { ElementRuleId } from '@wcs/shared';
import type { Pagina } from './paginas.ts';

/**
 * Een mutatie wijzigt de pagina en geeft `false` terug als er niets te wijzigen viel, bv. andere
 * classes op een pagina zonder classes. Dan maken we geen paar.
 */
export type Mutatie = (pagina: Pagina) => boolean;

export const MUTATIES = {
  'extra-div': ({ fouten }) => {
    for (const blok of new Set(fouten.map((fout) => blokVan(fout.element)))) {
      const div = blok.ownerDocument.createElement('div');
      blok.replaceWith(div);
      div.append(blok);
    }
    return true;
  },

  'andere-volgorde': ({ fouten }) => {
    for (const lijst of new Set(fouten.map((fout) => lijstVan(fout.element)))) {
      lijst.append(...[...lijst.children].reverse());
    }
    return true;
  },

  'element-ervoor': ({ fouten }) => {
    for (const blok of new Set(fouten.map((fout) => blokVan(fout.element)))) {
      const nieuw = blok.ownerDocument.createElement('div');
      nieuw.textContent = 'Extra uitleg';
      blok.before(nieuw);
    }
    return true;
  },

  'andere-classes': ({ dom }) => {
    const { document } = dom.window;
    const namen = new Map<string, string>();
    for (const element of document.querySelectorAll('[class]')) {
      const nieuwe = [...element.classList].map((naam) => {
        if (!namen.has(naam)) namen.set(naam, `x${namen.size + 1}`);
        return namen.get(naam);
      });
      element.setAttribute('class', nieuwe.join(' '));
    }
    // De opmaak moet dezelfde blijven, anders verdwijnen contrastfouten
    for (const style of document.querySelectorAll('style')) {
      style.textContent = style.textContent.replace(/\.([a-z][\w-]*)/g, (heel, naam: string) =>
        namen.has(naam) ? `.${namen.get(naam)}` : heel,
      );
    }
    return namen.size > 0;
  },

  'andere-id': ({ dom, fouten }) => {
    const { document } = dom.window;
    let nummer = 0;
    for (const element of document.querySelectorAll('[id]')) {
      const nieuw = `veld${++nummer}`;
      for (const naam of ['for', 'aria-labelledby']) {
        document.querySelector(`[${naam}="${element.id}"]`)?.setAttribute(naam, nieuw);
      }
      element.id = nieuw;
    }
    return fouten.some((fout) => fout.element.id !== '');
  },

  'andere-tekst': ({ fouten }) => {
    const metTekst = fouten.filter(
      ({ ruleId, element }) => ruleId === 'color-contrast' && element.children.length === 0,
    );
    metTekst.forEach(({ element }, i) => {
      element.textContent = TEKSTEN[i % TEKSTEN.length] ?? '';
    });
    return metTekst.length > 0;
  },

  'overtreding-weg': (pagina) => {
    verwijderEerste(pagina);
    return true;
  },

  'overtreding-erbij': (pagina) => {
    voegToe(pagina);
    return true;
  },

  /** Lastigste geval: de oude fout is opgelost en een gelijkaardige is nieuw. */
  'overtreding-vervangen': (pagina) => {
    const regels = regelsVan(pagina);
    verwijderEerste(pagina);
    voegToe(pagina, regels);
    return true;
  },
} satisfies Record<string, Mutatie>;

export type MutatieNaam = keyof typeof MUTATIES;

const TEKSTEN = [
  'Bekijk het aanbod',
  'Sinds vorige week',
  'Vraag het ons',
  'Meer dan genoeg',
  'Tot snel',
];

/** Eén voorbeeld per regel. De elementen lijken bewust op gewone elementen van die soort. */
const NIEUWE_FOUTEN: Record<ElementRuleId, string> = {
  'color-contrast': '<p style="color: #999999; background: #ffffff">Kleine lettertjes</p>',
  'image-alt': '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="40" height="40">',
  label: '<input type="text" name="opmerking">',
  'button-name':
    '<button type="button"><svg aria-hidden="true" width="12" height="12"></svg></button>',
  'form-http-action':
    '<form action="http://example.com/reactie" method="post"><button type="submit">Reageer</button></form>',
};

/** Een div mag niet in een p staan. Daarom nemen we dan de hele p. */
function blokVan(element: Element): Element {
  return element.closest('p') ?? element;
}

/** De dichtste lijst van minstens drie elementen waar dit element in zit. */
function lijstVan(element: Element): Element {
  let lijst = element.parentElement;
  while (lijst && lijst.children.length < 3) lijst = lijst.parentElement;
  if (!lijst) throw new Error('Geen lijst van drie elementen gevonden');
  return lijst;
}

function regelsVan({ fouten }: Pagina): ElementRuleId[] {
  return [...new Set(fouten.map((fout) => fout.ruleId))];
}

/** Verwijdert per regel het eerste foute element, samen met wat erin zit. */
function verwijderEerste(pagina: Pagina): void {
  for (const regel of regelsVan(pagina)) {
    pagina.fouten.find((fout) => fout.ruleId === regel)?.element.remove();
  }
}

/** Voegt per regel één nieuwe fout toe, vooraan in de pagina. */
function voegToe(pagina: Pagina, regels = regelsVan(pagina)): void {
  const main = pagina.dom.window.document.querySelector('main');
  if (!main) throw new Error('Pagina zonder main');
  for (const ruleId of regels) {
    main.insertAdjacentHTML('afterbegin', NIEUWE_FOUTEN[ruleId]);
    const element = main.firstElementChild;
    if (element) pagina.fouten.push({ ruleId, element });
  }
}

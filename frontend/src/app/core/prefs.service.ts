import { Injectable, effect, signal } from '@angular/core';
import { MOIS, TEXTES } from './i18n';
import { AR } from './i18n-ar';

export type Langue = 'fr' | 'ar';

function lire(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function ecrire(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    // Stockage indisponible (navigation privée, quota plein) : la préférence reste valable pour cette session.
  }
}

@Injectable({ providedIn: 'root' })
export class PrefsService {
  readonly langue = signal<Langue>(lire('zitoun_bank_langue') === 'ar' ? 'ar' : 'fr');
  readonly sombre = signal<boolean>(
    lire('zitoun_bank_sombre') !== null
      ? lire('zitoun_bank_sombre') === '1'
      : typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches,
  );
  /** Menu latéral réduit à une barre d’icônes (ordinateur uniquement). */
  readonly menuReduit = signal<boolean>(lire('zitoun_bank_menu_reduit') === '1');

  constructor() {
    effect(() => {
      const l = this.langue();
      document.documentElement.lang = l;
      document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
      ecrire('zitoun_bank_langue', l);
    });
    effect(() => {
      const s = this.sombre();
      document.documentElement.classList.toggle('dark', s);
      ecrire('zitoun_bank_sombre', s ? '1' : '0');
    });
    effect(() => ecrire('zitoun_bank_menu_reduit', this.menuReduit() ? '1' : '0'));
  }

  basculerMenu(): void {
    this.menuReduit.update((r) => !r);
  }

  basculerLangue(): void {
    this.langue.update((l) => (l === 'fr' ? 'ar' : 'fr'));
  }

  basculerTheme(): void {
    this.sombre.update((s) => !s);
  }

  /**
   * Traduit une clé de TEXTES, ou directement un texte français (voir AR), puis remplace
   * les variables {nom} par leur valeur, elle aussi traduite. Un texte inconnu est rendu tel quel.
   */
  t(cle: string, vars?: Record<string, string | number>): string {
    let texte = this.traduire(cle);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        const val = typeof v === 'string' ? this.traduire(v) : String(v);
        texte = texte.replaceAll(`{${k}}`, () => val);
      }
    }
    return texte;
  }

  private traduire(cle: string): string {
    const texte = TEXTES[cle]?.[this.langue()];
    if (texte !== undefined) return texte;
    // hasOwn : une parcelle nommée « constructor » ne doit pas renvoyer une méthode d’Object.
    return this.langue() === 'ar' && Object.hasOwn(AR, cle) ? AR[cle] : cle;
  }

  private get locale(): string {
    return this.langue() === 'ar' ? 'ar-TN' : 'fr-FR';
  }

  /** Formate un nombre selon la langue : 1 234,5 en français, chiffres arabes en arabe. */
  nombre(valeur: number, decimales = 0): string {
    return new Intl.NumberFormat(this.locale, {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    })
      .format(valeur)
      .replace(/\u202f/g, '\u00a0');
  }

  date(iso: string): string {
    const [a, m, j] = iso.slice(0, 10).split('-');
    return `${j}/${m}/${a}`;
  }

  /** Date en toutes lettres (« Lundi 3 mars ») dans la langue de l’interface. */
  dateTexte(d: Date, options: Intl.DateTimeFormatOptions): string {
    const texte = new Intl.DateTimeFormat(this.locale, options).format(d);
    return texte.charAt(0).toUpperCase() + texte.slice(1);
  }

  /** Énumération traduite : « Sfax, Sousse et Mahdia ». */
  liste(elements: string[]): string {
    return new Intl.ListFormat(this.locale).format(elements.map((x) => this.t(x)));
  }

  mois(index: number): string {
    return MOIS[this.langue()][index];
  }
}

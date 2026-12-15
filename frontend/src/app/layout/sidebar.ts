import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { PrefsService } from '../core/prefs.service';
import { Icon } from '../shared/ui/icon';
import { Logo } from '../shared/ui/brand';

export const LIENS = [
  { path: '/tableau-de-bord', cle: 'nav.dashboard', icone: 'grille' },
  { path: '/calendrier', cle: 'nav.calendrier', icone: 'calendrier' },
  { path: '/meteo', cle: 'nav.meteo', icone: 'soleil' },
  { path: '/verger', cle: 'nav.verger', icone: 'arbre' },
  { path: '/recoltes', cle: 'nav.recoltes', icone: 'panier' },
  { path: '/production', cle: 'nav.production', icone: 'goutte' },
  { path: '/stocks', cle: 'nav.stocks', icone: 'caisse' },
  { path: '/marche', cle: 'nav.marche', icone: 'etiquette' },
  { path: '/ventes', cle: 'nav.ventes', icone: 'billet' },
  { path: '/simulateur', cle: 'nav.simulateur', icone: 'calculatrice' },
  { path: '/profil', cle: 'nav.profil', icone: 'profil' },
];

type Largeur = 'mobile' | 'tablette' | 'bureau';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.open]': 'open()', '[class.rail]': 'rail()' },
  template: `
    <div class="voile" (click)="fermer.emit()" aria-hidden="true"></div>
    <aside class="panneau" [attr.aria-label]="prefs.t('nav.espace')">
      <div class="haut">
        <a
          routerLink="/tableau-de-bord"
          class="logo-lien"
          [attr.aria-label]="prefs.t('Zitoun Bank, tableau de bord')"
          (click)="fermer.emit()"
        >
          <app-logo [inverse]="true" />
        </a>
        <button
          type="button"
          class="fermer"
          (click)="fermer.emit()"
          [attr.aria-label]="prefs.t('nav.fermer')"
        >
          <app-icon name="fermer" />
        </button>
      </div>

      <nav id="nav-principale" [attr.aria-label]="prefs.t('nav.principal')">
        <div class="pistes" #pistes>
          <!-- Un seul repère doré qui glisse d’un lien à l’autre au lieu de sauter. -->
          <span class="indicateur" #indicateur aria-hidden="true"></span>
          <ul>
            @for (l of liens; track l.path; let i = $index) {
              <li>
                <a
                  [routerLink]="l.path"
                  routerLinkActive="actif"
                  #rla="routerLinkActive"
                  (isActiveChange)="$event && actif.set(i)"
                  [attr.aria-current]="rla.isActive ? 'page' : null"
                  [attr.title]="rail() ? prefs.t(l.cle) : null"
                  (click)="fermer.emit()"
                >
                  <app-icon [name]="l.icone" tone="mono" />
                  <span class="txt">{{ prefs.t(l.cle) }}</span>
                </a>
              </li>
            }
          </ul>
        </div>
      </nav>

      <div class="bas">
        <button
          type="button"
          class="action bascule"
          [class.inverse]="rail() !== (prefs.langue() === 'ar')"
          (click)="prefs.basculerMenu()"
          aria-controls="nav-principale"
          [attr.aria-expanded]="!rail()"
          [attr.title]="rail() ? prefs.t('nav.agrandir') : null"
        >
          <app-icon name="panneau" /><span class="txt">{{
            prefs.t(rail() ? 'nav.agrandir' : 'nav.reduire')
          }}</span>
        </button>
        <div class="moi">
          <span class="avatar" aria-hidden="true">{{ initiales() }}</span>
          <span class="txt">
            <strong>{{ auth.user()?.prenom }} {{ auth.user()?.nom }}</strong>
            <small>{{ prefs.t(auth.user()?.region ?? '') || '' }}</small>
          </span>
        </div>
        <button
          type="button"
          class="action"
          (click)="auth.logout()"
          [attr.title]="rail() ? prefs.t('nav.deconnexion') : null"
        >
          <app-icon name="sortie" /><span class="txt">{{ prefs.t('nav.deconnexion') }}</span>
        </button>
      </div>
    </aside>
  `,
  styles: `
    /* Les marges sont calculées pour que chaque icône garde exactement la même position
       entre le menu large (256 px) et la barre d’icônes (84 px) : seule la largeur bouge. */
    :host {
      display: contents;
    }
    .panneau {
      position: sticky;
      top: 0;
      height: 100vh;
      width: var(--sidebar-w);
      flex: none;
      z-index: 40;
      display: flex;
      flex-direction: column;
      gap: 28px;
      padding: 22px 14px 18px;
      background: var(--nav-bg);
      color: var(--nav-fg);
      overflow: hidden;
      transition: width var(--dur-2) var(--ease-out);
    }
    :host(.rail) .panneau {
      width: var(--rail-w);
    }
    .txt {
      white-space: nowrap;
      transition: opacity var(--dur-1) ease;
    }
    :host(.rail) .txt,
    :host(.rail) .haut ::ng-deep .nom {
      opacity: 0;
    }
    .haut ::ng-deep .nom {
      transition: opacity var(--dur-1) ease;
    }
    .haut {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px;
      min-height: 44px;
      overflow: hidden;
    }
    .logo-lien {
      text-decoration: none;
      border-radius: var(--r-md);
    }
    .logo-lien:focus-visible {
      box-shadow: 0 0 0 3px var(--nav-focus);
    }
    .fermer {
      display: none;
    }
    nav {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      margin: 0 -4px;
      padding: 0 4px;
    }
    .pistes {
      position: relative;
    }
    .indicateur {
      position: absolute;
      inset-inline: 0;
      top: 0;
      height: 46px;
      border-radius: var(--r-md);
      background: var(--nav-active-bg);
      opacity: 0;
      transition:
        transform var(--dur-2) var(--ease-out),
        height var(--dur-2) var(--ease-out);
    }
    .pistes.pret .indicateur {
      opacity: 1;
    }
    ul {
      position: relative;
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    nav a {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 46px;
      padding: 0 17px;
      border-radius: var(--r-md);
      color: var(--nav-fg);
      text-decoration: none;
      font-weight: 500;
      overflow: hidden;
      transition:
        background-color var(--dur-1) ease,
        color var(--dur-2) ease;
    }
    nav a app-icon {
      width: 22px;
      height: 22px;
      flex: none;
      opacity: 0.9;
    }
    nav a:hover {
      background: var(--nav-hover);
      color: var(--nav-fg-strong);
    }
    nav a:focus-visible {
      box-shadow: 0 0 0 3px var(--nav-focus);
    }
    nav a.actif {
      background: var(--nav-active-bg);
      color: var(--nav-active-fg);
      font-weight: 700;
    }
    .pistes.pret a.actif {
      background: transparent;
    }
    nav a.actif app-icon {
      opacity: 1;
    }
    .bas {
      display: flex;
      flex-direction: column;
      gap: 6px;
      border-top: 1px solid var(--nav-line);
      padding-top: 14px;
    }
    .moi {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 4px 8px;
      min-width: 0;
      overflow: hidden;
    }
    .avatar {
      width: 40px;
      height: 40px;
      flex: none;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--or);
      color: var(--olive-900);
      font-weight: 700;
      font-size: var(--fs-ui);
    }
    .moi .txt {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .moi strong {
      color: var(--nav-fg-strong);
      font-size: var(--fs-ui);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .moi small {
      color: var(--nav-fg-muted);
      font-size: var(--fs-sm);
    }
    .action {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 18px;
      border: none;
      border-radius: var(--r-md);
      background: transparent;
      color: var(--nav-fg);
      cursor: pointer;
      font-weight: 500;
      text-align: start;
      overflow: hidden;
      transition:
        background-color var(--dur-1) ease,
        color var(--dur-1) ease;
    }
    .action app-icon {
      width: 20px;
      height: 20px;
      flex: none;
      transition: transform var(--dur-2) var(--ease-out);
    }
    .bascule.inverse app-icon {
      transform: scaleX(-1);
    }
    .action:hover {
      background: var(--nav-hover);
      color: var(--nav-fg-strong);
    }
    .action:focus-visible {
      box-shadow: 0 0 0 3px var(--nav-focus);
    }
    .voile {
      display: none;
    }

    /* Tablette : toujours en barre d’icônes, le bouton de réduction n’a pas d’utilité. */
    @media (max-width: 1100px) {
      .bascule {
        display: none;
      }
    }

    @media (max-width: 720px) {
      .panneau {
        position: fixed;
        inset-block: 0;
        inset-inline-start: 0;
        width: min(86vw, 320px);
        height: 100dvh;
        transform: translateX(-104%);
        transition: transform 260ms var(--ease-out);
        box-shadow: var(--shadow-3);
        z-index: 70;
      }
      :host-context([dir='rtl']) .panneau {
        transform: translateX(104%);
      }
      :host(.open) .panneau {
        transform: none !important;
      }
      .fermer {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border: none;
        border-radius: var(--r-md);
        background: var(--nav-hover);
        color: var(--nav-fg-strong);
        cursor: pointer;
      }
      .fermer app-icon {
        width: 22px;
        height: 22px;
      }
      .voile {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 69;
        background: var(--overlay);
        opacity: 0;
        pointer-events: none;
        transition: opacity var(--dur-2) ease;
      }
      :host(.open) .voile {
        opacity: 1;
        pointer-events: auto;
      }
    }
  `,
})
export class Sidebar {
  readonly auth = inject(AuthService);
  readonly prefs = inject(PrefsService);
  readonly open = input(false);
  readonly fermer = output<void>();
  readonly liens = LIENS;

  /** Index du lien actif, mis à jour par routerLinkActive. */
  readonly actif = signal(-1);

  private readonly largeur = signal<Largeur>(this.largeurActuelle());
  /** Barre d’icônes : toujours sur tablette, au choix de l’utilisateur sur ordinateur, jamais sur mobile. */
  readonly rail = computed(
    () => this.largeur() === 'tablette' || (this.largeur() === 'bureau' && this.prefs.menuReduit()),
  );

  private readonly pistes = viewChild.required<ElementRef<HTMLElement>>('pistes');
  private readonly indicateur = viewChild.required<ElementRef<HTMLElement>>('indicateur');

  readonly initiales = computed(() => {
    const u = this.auth.user();
    return u ? `${u.prenom[0] ?? ''}${u.nom[0] ?? ''}`.toUpperCase() : 'ZB';
  });

  constructor() {
    const requetes = [matchMedia('(max-width: 720px)'), matchMedia('(max-width: 1100px)')];
    const maj = () => this.largeur.set(this.largeurActuelle());
    requetes.forEach((m) => m.addEventListener('change', maj));
    inject(DestroyRef).onDestroy(() =>
      requetes.forEach((m) => m.removeEventListener('change', maj)),
    );

    // Lecture de la position du lien actif, puis déplacement du repère (sans nouveau rendu Angular).
    afterRenderEffect({
      earlyRead: () => {
        this.actif();
        this.rail();
        const lien = this.pistes().nativeElement.querySelector<HTMLElement>('a.actif');
        return lien ? { y: lien.offsetTop, h: lien.offsetHeight } : null;
      },
      write: (position) => {
        const p = position();
        const pistes = this.pistes().nativeElement;
        const repere = this.indicateur().nativeElement;
        if (!p) {
          pistes.classList.remove('pret');
          return;
        }
        const premier = !pistes.classList.contains('pret');
        if (premier) repere.style.transition = 'none';
        repere.style.transform = `translateY(${p.y}px)`;
        repere.style.height = `${p.h}px`;
        if (premier) {
          void repere.offsetHeight;
          repere.style.transition = '';
          pistes.classList.add('pret');
        }
      },
    });
  }

  private largeurActuelle(): Largeur {
    if (matchMedia('(max-width: 720px)').matches) return 'mobile';
    if (matchMedia('(max-width: 1100px)').matches) return 'tablette';
    return 'bureau';
  }
}

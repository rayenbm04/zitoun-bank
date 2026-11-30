import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PrefsService } from '../../core/prefs.service';
import { AnimatedNumber } from '../../shared/ui/animated-number';
import { Icon } from '../../shared/ui/icon';

/**
 * La saison de l’exploitation en une ligne : récolté → pressé → huile produite → vendu.
 * Deux « conduites » montrent les proportions réelles : la part des olives déjà pressées
 * (le reste attend le moulin) et la part de l’huile déjà vendue (le reste est en stock).
 */
@Component({
  selector: 'app-flux-saison',
  imports: [RouterLink, AnimatedNumber, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flux" [class.anime]="anime()" aria-labelledby="t-flux">
      <div class="tete">
        <h2 id="t-flux">{{ p.t('fx.titre') }}</h2>
        @if (presseKg() > 0) {
          <p class="rendement">
            {{ p.t('fx.rendement') }}
            <strong
              ><app-nombre [valeur]="rendement()" [decimales]="1" [depuisZero]="anime()" />
              %</strong
            >
          </p>
        }
      </div>

      @if (recolteKg() > 0) {
        <div class="grille">
          @for (e of etapes(); track e.cle; let i = $index) {
            <a [class]="'etape e' + i" [routerLink]="e.lien">
              @if (i > 0) {
                <app-icon name="chevron-fin" class="fleche" />
              }
              <span class="libelle">{{ p.t(e.cle) }}</span>
              <span class="valeur"
                ><app-nombre [valeur]="e.valeur" [depuisZero]="anime()" /><small>{{
                  p.t(e.unite)
                }}</small></span
              >
            </a>
          }

          <div class="conduite c-olives">
            <div class="piste" role="img" [attr.aria-label]="resumeOlives()">
              <span class="plein" [style.flex-basis.%]="partPressee()"></span>
              <span class="reste"></span>
            </div>
            <p class="legende" [class.attention]="enAttenteKg() > seuilOlives()">
              <span class="pastille"></span>
              {{ p.t('fx.attente', { v: p.nombre(enAttenteKg()) }) }}
            </p>
          </div>

          <div class="conduite c-huile">
            <div class="piste" role="img" [attr.aria-label]="resumeHuile()">
              <span class="plein" [style.flex-basis.%]="partVendue()"></span>
              <span class="reste"></span>
            </div>
            <p class="legende">
              <span class="pastille"></span>
              {{ p.t('fx.stock', { v: p.nombre(stockL()) }) }}
            </p>
          </div>
        </div>
      } @else {
        <div class="vide">
          <p>{{ p.t('fx.vide') }}</p>
          <a routerLink="/recoltes" class="btn btn-primary">{{ p.t('fx.vide.action') }}</a>
        </div>
      }
    </section>
  `,
  styles: `
    .flux {
      --fond: var(--olive-900);
      --texte: var(--creme);
      --discret: var(--nav-fg-muted);
      --trait: rgba(253, 251, 245, 0.14);
      --piste: rgba(253, 251, 245, 0.1);
      position: relative;
      padding: var(--sp-6) var(--sp-8) var(--sp-8);
      border-radius: var(--r-lg);
      background: var(--fond);
      color: var(--texte);
    }
    :host-context(html.dark) .flux {
      --fond: var(--surface-2);
      --texte: var(--text-strong);
      --discret: var(--text-muted);
      --trait: var(--border);
      --piste: var(--surface-sunk);
      border: 1px solid var(--border);
    }
    .tete {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--sp-4);
      flex-wrap: wrap;
      margin-bottom: var(--sp-6);
    }
    h2 {
      color: var(--texte);
      font-size: var(--fs-lg);
    }
    .rendement {
      color: var(--discret);
      font-size: var(--fs-sm);
    }
    .rendement strong {
      color: var(--or-clair);
      font-size: var(--fs-md);
      margin-inline-start: 4px;
    }

    /* Bureau : 4 étapes sur une ligne, les deux conduites dessous (olives sous 1-2, huile sous 3-4). */
    .grille {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      grid-template-areas:
        'e0 e1 e2 e3'
        'co co ch ch';
      column-gap: var(--sp-6);
      row-gap: var(--sp-5);
    }
    .e0 {
      grid-area: e0;
    }
    .e1 {
      grid-area: e1;
    }
    .e2 {
      grid-area: e2;
    }
    .e3 {
      grid-area: e3;
    }
    .c-olives {
      grid-area: co;
    }
    .c-huile {
      grid-area: ch;
    }

    .etape {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: var(--sp-2) 0;
      color: inherit;
      text-decoration: none;
      border-radius: var(--r-sm);
    }
    .etape:focus-visible {
      box-shadow: 0 0 0 3px var(--nav-focus);
    }
    .libelle {
      color: var(--discret);
      font-size: var(--fs-sm);
      font-weight: 600;
      transition: color var(--dur-1) ease;
    }
    .etape:hover .libelle {
      color: var(--texte);
    }
    .valeur {
      font-size: var(--fs-xl);
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.15;
      white-space: nowrap;
    }
    .valeur small {
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--discret);
      margin-inline-start: 6px;
      letter-spacing: 0;
    }
    .fleche {
      position: absolute;
      inset-inline-start: calc(var(--sp-6) / -2 - 9px);
      top: 50%;
      width: 18px;
      height: 18px;
      color: var(--discret);
      opacity: 0.7;
    }

    .conduite {
      display: flex;
      flex-direction: column;
      gap: var(--sp-2);
      padding-top: var(--sp-4);
      border-top: 1px solid var(--trait);
    }
    .piste {
      display: flex;
      height: 10px;
      gap: 3px;
    }
    .piste span {
      border-radius: var(--r-pill);
    }
    .plein {
      flex: 0 1 auto;
      background: var(--sauge);
      transform-origin: left center;
    }
    .c-huile .plein {
      background: var(--huile);
    }
    .reste {
      flex: 1 1 0;
      min-width: 6px;
      background: repeating-linear-gradient(-45deg, var(--piste) 0 4px, transparent 4px 8px);
      box-shadow: inset 0 0 0 1px var(--trait);
    }
    .legende {
      display: flex;
      align-items: center;
      gap: var(--sp-2);
      color: var(--discret);
      font-size: var(--fs-sm);
    }
    .legende.attention {
      color: var(--or-clair);
      font-weight: 600;
    }
    .pastille {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px currentColor;
    }

    /* Premier chargement : les conduites se remplissent, l’olive puis l’huile. */
    .anime .plein {
      animation: remplir 900ms var(--ease-out) both;
    }
    .anime .c-huile .plein {
      animation-delay: 180ms;
    }
    .anime .reste,
    .anime .legende {
      animation: fondu var(--dur-3) ease 500ms both;
    }
    @keyframes remplir {
      from {
        transform: scaleX(0);
      }
    }
    @keyframes fondu {
      from {
        opacity: 0;
      }
    }
    :host-context([dir='rtl']) .plein {
      transform-origin: right center;
    }

    .vide {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sp-4);
      flex-wrap: wrap;
    }
    .vide p {
      color: var(--discret);
      max-width: 52ch;
    }

    @media (max-width: 720px) {
      .flux {
        padding: var(--sp-5) var(--sp-4) var(--sp-6);
      }
      .grille {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-template-areas:
          'e0 e1'
          'co co'
          'e2 e3'
          'ch ch';
        column-gap: var(--sp-4);
        row-gap: var(--sp-3);
      }
      .fleche {
        display: none;
      }
      .valeur {
        font-size: var(--fs-lg);
      }
      .conduite {
        border-top: none;
        padding-top: 0;
        margin-bottom: var(--sp-3);
      }
    }
  `,
})
export class FluxSaison {
  readonly p = inject(PrefsService);

  readonly recolteKg = input.required<number>();
  readonly presseKg = input.required<number>();
  readonly huileL = input.required<number>();
  readonly venduL = input.required<number>();
  readonly rendement = input.required<number>();
  readonly seuilOlives = input.required<number>();
  /** Animation de remplissage : au premier chargement des données seulement. */
  readonly anime = input(false);

  readonly etapes = computed(() => [
    { cle: 'fx.recolte', valeur: this.recolteKg(), unite: 'u.kg', lien: '/recoltes' },
    { cle: 'fx.presse', valeur: this.presseKg(), unite: 'u.kg', lien: '/production' },
    { cle: 'fx.huile', valeur: this.huileL(), unite: 'u.L', lien: '/stocks' },
    { cle: 'fx.vendu', valeur: this.venduL(), unite: 'u.L', lien: '/ventes' },
  ]);

  readonly enAttenteKg = computed(() => Math.max(0, this.recolteKg() - this.presseKg()));
  readonly stockL = computed(() => Math.max(0, this.huileL() - this.venduL()));
  readonly partPressee = computed(() => part(this.presseKg(), this.recolteKg()));
  readonly partVendue = computed(() => part(this.venduL(), this.huileL()));

  readonly resumeOlives = computed(() =>
    this.p.t('fx.olives.aria', {
      pct: Math.round(this.partPressee()),
      v: this.p.nombre(this.enAttenteKg()),
    }),
  );
  readonly resumeHuile = computed(() =>
    this.p.t('fx.huile.aria', {
      pct: Math.round(this.partVendue()),
      v: this.p.nombre(this.stockL()),
    }),
  );
}

function part(valeur: number, total: number): number {
  return total > 0 ? Math.min(100, (valeur / total) * 100) : 0;
}

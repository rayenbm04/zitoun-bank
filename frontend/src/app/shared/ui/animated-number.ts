import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { PrefsService } from '../../core/prefs.service';

const DUREE_MS = 700;
const ralentir = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Nombre qui glisse vers sa nouvelle valeur quand elle change (après un enregistrement,
 * un changement de filtre). Au premier affichage il part de zéro seulement si `depuisZero`
 * est vrai (premier chargement des données) ; sinon il s’affiche directement.
 * Les lecteurs d’écran reçoivent uniquement la valeur finale.
 */
@Component({
  selector: 'app-nombre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span aria-hidden="true">{{ texte() }}</span
    ><span class="sr-only">{{ texteFinal() }}</span>`,
  styles: `
    :host {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class AnimatedNumber {
  private readonly p = inject(PrefsService);

  readonly valeur = input.required<number>();
  readonly decimales = input(0);
  readonly depuisZero = input(false);

  private readonly affiche = signal<number | null>(null);
  readonly texte = computed(() => this.p.nombre(this.affiche() ?? this.valeur(), this.decimales()));
  readonly texteFinal = computed(() => this.p.nombre(this.valeur(), this.decimales()));

  private image = 0;

  constructor() {
    const reduit =
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.image));

    effect(() => {
      const cible = this.valeur();
      untracked(() => {
        const actuel = this.affiche();
        const depart = actuel ?? (this.depuisZero() ? 0 : cible);
        if (reduit || depart === cible) {
          this.affiche.set(cible);
          return;
        }
        cancelAnimationFrame(this.image);
        const debut = performance.now();
        const pas = (t: number) => {
          const k = Math.min(1, (t - debut) / DUREE_MS);
          this.affiche.set(depart + (cible - depart) * ralentir(k));
          if (k < 1) this.image = requestAnimationFrame(pas);
        };
        this.image = requestAnimationFrame(pas);
      });
    });
  }
}

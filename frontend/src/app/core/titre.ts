import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { PrefsService } from './prefs.service';

/** Titre de l’onglet dans la langue de l’interface, mis à jour aussi quand la langue change. */
@Injectable()
export class TitreTraduit extends TitleStrategy {
  private readonly prefs = inject(PrefsService);
  private readonly onglet = inject(Title);
  private readonly titre = signal('');

  constructor() {
    super();
    effect(() => {
      // « Ventes – Zitoun Bank » : seul le nom de la page se traduit.
      const [page, ...marque] = this.titre().split(' – ');
      if (page) this.onglet.setTitle([this.prefs.t(page), ...marque].join(' – '));
    });
  }

  override updateTitle(etat: RouterStateSnapshot): void {
    this.titre.set(this.buildTitle(etat) ?? '');
  }
}

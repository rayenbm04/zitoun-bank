import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { DataService } from '../../core/data.service';
import { Offre, Parcelle } from '../../core/models';
import { PrefsService } from '../../core/prefs.service';
import { Icon } from '../../shared/ui/icon';
import { ToastService } from '../../shared/ui/toast';

/** Emprise de la Tunisie : vue de départ et limite de déplacement de la carte. */
const TUNISIE = L.latLngBounds([30.2, 7.4], [37.6, 11.7]);

/** Les déplacements animés de la carte sont coupés si le système demande moins d’animations. */
const animer = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

const CLASSE_QUALITE: Record<string, string> = {
  'Extra vierge': 'q-extra',
  Vierge: 'q-vierge',
  Ordinaire: 'q-ord',
};

/** Distance à vol d’oiseau en km (formule de haversine). */
export function distanceKm(a: L.LatLngLiteral, b: L.LatLngLiteral): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function echapper(texte: string): string {
  const el = document.createElement('span');
  el.textContent = texte;
  return el.innerHTML;
}

/**
 * Carte des points de vente (étiquettes de prix), des parcelles de l’agriculteur et de sa position.
 * L’agriculteur place lui-même ses parcelles : il en choisit une, puis clique sur la carte
 * ou utilise sa position actuelle.
 */
@Component({
  selector: 'app-carte-marche',
  imports: [Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './carte-marche.css',
  template: `
    <div class="carte-outils">
      <button
        type="button"
        class="btn btn-outline btn-sm"
        (click)="localiser()"
        [disabled]="recherche()"
      >
        <app-icon name="lieu" />{{ p.t(position() ? 'Recentrer sur moi' : 'Me localiser') }}
      </button>

      @if (data.parcelles().length) {
        <div class="carte-placer">
          <label for="c-parcelle" class="field-label">{{ p.t('Placer une parcelle') }}</label>
          <select
            id="c-parcelle"
            class="input"
            [value]="aPlacer() ?? ''"
            (change)="choisirParcelle($any($event.target).value)"
          >
            <option value="">{{ p.t('Choisir une parcelle') }}</option>
            @for (x of data.parcelles(); track x.id) {
              <option [value]="x.id">
                {{ x.nom }}{{ x.latitude === null ? ' (' + p.t('à placer') + ')' : '' }}
              </option>
            }
          </select>
        </div>
      } @else {
        <a class="btn btn-ghost btn-sm" routerLink="/verger">
          <app-icon name="plus" />{{ p.t('Ajouter une parcelle pour la placer sur la carte') }}
        </a>
      }
    </div>

    @if (parcelleAPlacer(); as x) {
      <div class="carte-consigne" role="status">
        <p>{{ p.t('Cliquez sur la carte à l’emplacement de « {n} ».', { n: x.nom }) }}</p>
        <div class="carte-consigne-actions">
          <button type="button" class="btn btn-secondary btn-sm" (click)="placerIci()">
            {{ p.t('Utiliser ma position') }}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="aPlacer.set(null)">
            {{ p.t('Annuler') }}
          </button>
        </div>
      </div>
    }

    <div
      #carte
      class="carte"
      dir="ltr"
      [class.en-placement]="aPlacer() !== null"
      role="region"
      [attr.aria-label]="p.t('Carte des points de vente et de vos parcelles')"
    ></div>

    <ul class="carte-legende">
      <li><span class="pin-prix q-extra">10,4</span>{{ p.t('Offre d’achat, prix en TND/L') }}</li>
      <li><span class="pin-prix q-extra best">★</span>{{ p.t('Meilleure offre') }}</li>
      <li><span class="pin-parcelle"></span>{{ p.t('Vos parcelles') }}</li>
      <li><span class="pin-moi"></span>{{ p.t('Votre position') }}</li>
    </ul>
  `,
})
export class CarteMarche {
  readonly data = inject(DataService);
  readonly p = inject(PrefsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Offres déjà filtrées par la page Marché. */
  readonly offres = input.required<Offre[]>();
  readonly meilleureId = input<number | null>(null);

  private readonly conteneur = viewChild.required<ElementRef<HTMLElement>>('carte');
  private carte?: L.Map;
  private readonly calqueOffres = L.layerGroup();
  private readonly calqueParcelles = L.layerGroup();
  private readonly calqueMoi = L.layerGroup();
  private readonly prete = signal(false);

  readonly position = signal<L.LatLngLiteral | null>(null);
  readonly recherche = signal(false);
  readonly aPlacer = signal<number | null>(null);
  readonly parcelleAPlacer = computed(
    () => this.data.parcelles().find((x) => x.id === this.aPlacer()) ?? null,
  );

  constructor() {
    afterNextRender(() => {
      const carte = L.map(this.conteneur().nativeElement, {
        maxBounds: TUNISIE.pad(0.3),
        minZoom: 6,
        zoomSnap: 0.5,
      }).fitBounds(TUNISIE);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(carte);
      this.calqueOffres.addTo(carte);
      this.calqueParcelles.addTo(carte);
      this.calqueMoi.addTo(carte);
      carte.on('click', (e: L.LeafletMouseEvent) => this.placer(e.latlng));
      this.carte = carte;
      this.prete.set(true);
    });
    inject(DestroyRef).onDestroy(() => this.carte?.remove());

    // Les offres suivent les filtres de la page ; la carte se recadre sur le résultat.
    effect(() => {
      if (this.prete()) this.dessinerOffres(this.offres(), this.meilleureId(), this.position());
    });
    effect(() => {
      if (!this.prete()) return;
      const offres = this.offres();
      if (offres.length) {
        this.carte!.flyToBounds(L.latLngBounds(offres.map((o) => [o.latitude, o.longitude])), {
          padding: [40, 40],
          maxZoom: 10,
          duration: 0.6,
          animate: animer(),
        });
      }
    });

    effect(() => {
      if (this.prete()) this.dessinerParcelles(this.data.parcelles());
    });
  }

  private dessinerOffres(
    offres: Offre[],
    meilleureId: number | null,
    moi: L.LatLngLiteral | null,
  ): void {
    this.calqueOffres.clearLayers();
    for (const o of offres) {
      const best = o.id === meilleureId;
      const marqueur = L.marker([o.latitude, o.longitude], {
        icon: L.divIcon({
          className: 'pin',
          iconSize: [0, 0],
          html: `<span class="pin-prix ${CLASSE_QUALITE[o.qualite]}${best ? ' best' : ''}">${
            best ? '★ ' : ''
          }${this.p.nombre(o.prixParL, 2)}</span>`,
        }),
        title: `${o.acheteur}, ${this.p.nombre(o.prixParL, 2)} ${this.p.t('TND/L')}`,
        zIndexOffset: best ? 1000 : 0,
        riseOnHover: true,
      });
      marqueur.bindPopup(() => this.popupOffre(o, moi), { className: 'carte-popup' });
      this.calqueOffres.addLayer(marqueur);
    }
  }

  private popupOffre(o: Offre, moi: L.LatLngLiteral | null): HTMLElement {
    const el = document.createElement('div');
    el.dir = this.p.langue() === 'ar' ? 'rtl' : 'ltr';
    const distance = moi
      ? `<p class="pop-distance">${echapper(
          this.p.t('À {n} km de vous', {
            n: this.p.nombre(distanceKm(moi, { lat: o.latitude, lng: o.longitude }), 0),
          }),
        )}</p>`
      : '';
    el.innerHTML = `
      <p class="pop-titre">${echapper(o.acheteur)}</p>
      <p class="pop-sous">${echapper(this.p.t('{t} à {r}', { t: o.type, r: o.region }))}</p>
      <p class="pop-prix"><strong>${this.p.nombre(o.prixParL, 2)}</strong> ${echapper(
        this.p.t('TND/L'),
      )} <span class="pop-q ${CLASSE_QUALITE[o.qualite]}">${echapper(this.p.t(o.qualite))}</span></p>
      <p class="pop-sous">${echapper(
        this.p.t('Jusqu’à {n} L', { n: this.p.nombre(o.quantiteMaxL) }),
      )}</p>
      ${distance}`;
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'btn btn-primary btn-sm';
    bouton.textContent = this.p.t('Vendre à {a}', { a: o.acheteur });
    bouton.addEventListener('click', () =>
      this.router.navigate(['/ventes'], { queryParams: { offre: o.id } }),
    );
    el.append(bouton);
    return el;
  }

  private dessinerParcelles(parcelles: Parcelle[]): void {
    this.calqueParcelles.clearLayers();
    for (const x of parcelles) {
      if (x.latitude === null || x.longitude === null) continue;
      const marqueur = L.marker([x.latitude, x.longitude], {
        icon: L.divIcon({
          className: 'pin',
          iconSize: [0, 0],
          html: '<span class="pin-parcelle"></span>',
        }),
        title: x.nom,
        zIndexOffset: 500,
      });
      marqueur.bindPopup(() => this.popupParcelle(x), { className: 'carte-popup' });
      this.calqueParcelles.addLayer(marqueur);
    }
  }

  private popupParcelle(x: Parcelle): HTMLElement {
    const el = document.createElement('div');
    el.dir = this.p.langue() === 'ar' ? 'rtl' : 'ltr';
    el.innerHTML = `
      <p class="pop-titre">${echapper(x.nom)}</p>
      <p class="pop-sous">${echapper(
        this.p.t('{r}, {s} ha, {n} oliviers', {
          r: x.region,
          s: this.p.nombre(x.superficieHa, 1),
          n: this.p.nombre(x.nbOliviers),
        }),
      )}</p>`;
    const actions = document.createElement('div');
    actions.className = 'pop-actions';
    const deplacer = document.createElement('button');
    deplacer.type = 'button';
    deplacer.className = 'btn btn-outline btn-sm';
    deplacer.textContent = this.p.t('Déplacer');
    deplacer.addEventListener('click', () => {
      this.carte?.closePopup();
      this.aPlacer.set(x.id);
    });
    const retirer = document.createElement('button');
    retirer.type = 'button';
    retirer.className = 'btn btn-ghost btn-sm';
    retirer.textContent = this.p.t('Retirer de la carte');
    retirer.addEventListener('click', async () => {
      this.carte?.closePopup();
      const erreur = await this.data.placerParcelle(x.id, null);
      if (erreur) this.toast.afficher('Parcelle non modifiée', erreur, 'danger');
    });
    actions.append(deplacer, retirer);
    el.append(actions);
    return el;
  }

  choisirParcelle(valeur: string): void {
    this.aPlacer.set(valeur ? Number(valeur) : null);
  }

  private async placer(latlng: L.LatLngLiteral): Promise<void> {
    const x = this.parcelleAPlacer();
    if (!x) return;
    if (!TUNISIE.contains(latlng)) {
      this.toast.afficher('Position refusée', 'La parcelle doit se trouver en Tunisie.', 'danger');
      return;
    }
    const erreur = await this.data.placerParcelle(x.id, latlng);
    if (erreur) {
      this.toast.afficher('Parcelle non placée', erreur, 'danger');
      return;
    }
    this.aPlacer.set(null);
    this.toast.afficher('Parcelle placée sur la carte', x.nom);
  }

  /** Demande la position du navigateur (seulement au clic : jamais au chargement de la page). */
  private demanderPosition(): Promise<L.LatLngLiteral | null> {
    if (!('geolocation' in navigator)) {
      this.toast.afficher(
        'Position indisponible',
        'Votre navigateur ne permet pas la localisation.',
        'danger',
      );
      return Promise.resolve(null);
    }
    this.recherche.set(true);
    return new Promise((resolve) =>
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          this.recherche.set(false);
          const moi = { lat: coords.latitude, lng: coords.longitude };
          this.position.set(moi);
          this.calqueMoi.clearLayers();
          L.circle(moi, {
            radius: coords.accuracy,
            className: 'moi-precision',
            interactive: false,
          }).addTo(this.calqueMoi);
          L.marker(moi, {
            icon: L.divIcon({
              className: 'pin',
              iconSize: [0, 0],
              html: '<span class="pin-moi"></span>',
            }),
            title: this.p.t('Votre position'),
            zIndexOffset: 2000,
          }).addTo(this.calqueMoi);
          resolve(moi);
        },
        () => {
          this.recherche.set(false);
          this.toast.afficher(
            'Position indisponible',
            'Autorisez la localisation dans votre navigateur puis réessayez.',
            'danger',
          );
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000 },
      ),
    );
  }

  async localiser(): Promise<void> {
    const moi = await this.demanderPosition();
    if (moi) this.carte?.flyTo(moi, 10, { duration: 0.8, animate: animer() });
  }

  async placerIci(): Promise<void> {
    const moi = await this.demanderPosition();
    if (moi) await this.placer(moi);
  }
}

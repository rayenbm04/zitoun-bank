import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { DataService, SEUIL_OLIVES_KG } from '../../core/data.service';
import { AuthService } from '../../core/auth.service';
import { PrefsService } from '../../core/prefs.service';
import { MeteoService, decrireTemps, regionValide } from '../../core/meteo.service';
import { QUALITES, Tache, Vente } from '../../core/models';
import { Badge } from '../../shared/ui/badge';
import { LineChart, Serie } from '../../shared/ui/charts';
import { Icon } from '../../shared/ui/icon';
import { EmptyState } from '../../shared/ui/empty-state';
import { AnimatedNumber } from '../../shared/ui/animated-number';
import { FluxSaison } from './flux-saison';

type Periode = '7' | '30' | 'saison';

/** Date locale AAAA-MM-JJ, `decalage` jours avant aujourd’hui (évite le décalage UTC de toISOString). */
function jourLocal(decalage = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - decalage);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const jj = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${jj}`;
}

const montant = (liste: Vente[]) => liste.reduce((s, v) => s + v.quantiteL * v.prixParL, 0);

const ORDRE_TON = { danger: 0, warn: 1, info: 2, ok: 3 } as const;

interface Activite {
  id: string;
  date: string;
  icone: string;
  titre: string;
  detail: string;
  valeur: string;
  lien: string;
  statut?: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Badge, LineChart, Icon, EmptyState, AnimatedNumber, FluxSaison],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);
  readonly p = inject(PrefsService);

  readonly meteo = toSignal(
    inject(MeteoService)
      .charger(regionValide(this.auth.user()?.region))
      .pipe(catchError(() => of(null))),
    { initialValue: null },
  );
  readonly temps = decrireTemps;
  readonly arrondi = Math.round;
  readonly abs = Math.abs;
  readonly seuilOlives = SEUIL_OLIVES_KG;

  /**
   * Vrai seulement quand les données arrivent après les squelettes (premier chargement) :
   * les nombres comptent, les conduites se remplissent, la courbe se trace.
   * En revenant sur la page plus tard, tout s’affiche directement.
   */
  readonly apparition = linkedSignal<boolean, boolean>({
    source: this.data.chargement,
    computation: (charge, avant) => {
      if (charge) return false;
      if (avant) return avant.source === true || avant.value;
      return this.data.chargementRecent();
    },
  });

  // Période : filtre les ventes et l’activité (la saison, elle, reste cumulée).
  readonly periodes: { id: Periode; cle: string }[] = [
    { id: '7', cle: 'db.p7' },
    { id: '30', cle: 'db.p30' },
    { id: 'saison', cle: 'db.pSaison' },
  ];
  readonly periode = signal<Periode>('30');
  readonly indexPeriode = computed(() => this.periodes.findIndex((x) => x.id === this.periode()));
  /** Les éléments de l’activité n’apparaissent en fondu qu’après un changement de période. */
  readonly filtreTouche = signal(false);

  choisirPeriode(id: Periode): void {
    this.filtreTouche.set(true);
    this.periode.set(id);
  }

  private readonly jours = computed(() =>
    this.periode() === 'saison' ? null : Number(this.periode()),
  );
  private readonly debut = computed(() => {
    const j = this.jours();
    return j === null ? null : jourLocal(j);
  });

  readonly ventesPeriode = computed(() => {
    const d = this.debut();
    return d ? this.data.ventes().filter((v) => v.date >= d) : this.data.ventes();
  });
  readonly montantPeriode = computed(() => montant(this.ventesPeriode()));
  readonly litresPeriode = computed(() =>
    this.ventesPeriode().reduce((s, v) => s + v.quantiteL, 0),
  );

  /** Comparaison avec la période précédente de même durée (rien pour la saison). */
  readonly evolution = computed(() => {
    const j = this.jours();
    if (j === null) return null;
    const debut = jourLocal(j),
      avant = jourLocal(2 * j);
    const precedent = montant(this.data.ventes().filter((v) => v.date >= avant && v.date < debut));
    if (precedent === 0) return { aucune: true, pct: 0, hausse: false, j };
    const pct = ((this.montantPeriode() - precedent) / precedent) * 100;
    return { aucune: false, pct, hausse: pct >= 0, j };
  });

  readonly venduL = computed(() => this.data.ventes().reduce((s, v) => s + v.quantiteL, 0));

  readonly meilleureExtra = computed(() =>
    this.data
      .offresExtra()
      .reduce<ReturnType<DataService['offresExtra']>[number] | null>(
        (best, o) => (!best || o.prixParL > best.prixParL ? o : best),
        null,
      ),
  );

  readonly valeurStock = computed(() => {
    const stock = this.data.stockParQualite();
    return QUALITES.reduce((s, q) => s + Math.max(0, stock[q]) * this.data.prixMoyen(q), 0);
  });

  // Alertes : les plus importantes d’abord, 3 visibles, le reste sur demande.
  readonly alertesTriees = computed(() =>
    [...this.data.alertes()].sort((a, b) => ORDRE_TON[a.ton] - ORDRE_TON[b.ton]),
  );
  readonly toutesAlertes = signal(false);
  readonly alertesTouchees = signal(false);
  basculerAlertes(): void {
    this.alertesTouchees.set(true);
    this.toutesAlertes.update((v) => !v);
  }
  readonly alertesVisibles = computed(() =>
    this.toutesAlertes() ? this.alertesTriees() : this.alertesTriees().slice(0, 3),
  );

  readonly activite = computed<Activite[]>(() => {
    const d = this.debut();
    const dansPeriode = (date: string) => !d || date >= d;
    const liste: Activite[] = [];
    for (const r of this.data.recoltes()) {
      if (!dansPeriode(r.date)) continue;
      liste.push({
        id: 'r' + r.id,
        date: r.date,
        icone: 'panier',
        titre: this.p.t('ac.recolte', { p: this.data.nomParcelle(r.parcelleId) }),
        detail: '',
        valeur: `+${this.p.nombre(r.quantiteKg)} ${this.p.t('u.kg')}`,
        lien: '/recoltes',
      });
    }
    for (const x of this.data.pressages()) {
      if (!dansPeriode(x.date)) continue;
      liste.push({
        id: 'p' + x.id,
        date: x.date,
        icone: 'goutte',
        titre: this.p.t('ac.pressage', { m: x.moulin }),
        detail: this.p.t('ac.pressage.detail', { o: this.p.nombre(x.olivesKg), q: x.qualite }),
        valeur: `+${this.p.nombre(x.huileL)} ${this.p.t('u.L')}`,
        lien: '/production',
      });
    }
    for (const v of this.data.ventes()) {
      if (!dansPeriode(v.date)) continue;
      liste.push({
        id: 'v' + v.id,
        date: v.date,
        icone: 'billet',
        titre: this.p.t('ac.vente', { a: v.acheteur }),
        detail: this.p.t('ac.vente.detail', { l: this.p.nombre(v.quantiteL), q: v.qualite }),
        valeur: `${this.p.nombre(v.quantiteL * v.prixParL, 2)} ${this.p.t('u.tnd')}`,
        lien: '/ventes',
        statut: v.statut,
      });
    }
    return liste.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  });

  readonly prochainsTravaux = computed(() => {
    const aujourdhui = jourLocal(0);
    return this.data
      .taches()
      .filter((t) => !t.faite && t.date >= aujourdhui)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  });

  readonly mois = computed(() => this.data.historiquePrix().map((x) => this.p.mois(x.mois)));
  readonly series = computed<Serie[]>(() => [
    {
      nom: this.p.t('Extra vierge'),
      couleur: 'or',
      valeurs: this.data.historiquePrix().map((x) => x['Extra vierge']),
    },
    {
      nom: this.p.t('Vierge'),
      couleur: 'olive',
      valeurs: this.data.historiquePrix().map((x) => x.Vierge),
    },
  ]);

  readonly aujourdhui = computed(() => {
    const d = new Date();
    return `${d.getDate()} ${this.p.mois(d.getMonth())} ${d.getFullYear()}`;
  });

  /** « Aujourd’hui », « Hier » ou la date. */
  quand(date: string): string {
    if (date === jourLocal(0)) return this.p.t('ac.aujourdhui');
    if (date === jourLocal(1)) return this.p.t('ac.hier');
    return this.p.date(date);
  }

  /** Parcelle et note de la tâche, séparées par une virgule ; seulement ce qui existe. */
  detailTache(t: Tache): string {
    const parcelle = t.parcelleId ? this.data.nomParcelle(t.parcelleId) : '';
    return [parcelle, t.note].filter(Boolean).join(', ');
  }

  jourDuMois(date: string): string {
    return String(Number(date.slice(8, 10)));
  }
  moisCourt(date: string): string {
    return this.p.mois(Number(date.slice(5, 7)) - 1);
  }
}

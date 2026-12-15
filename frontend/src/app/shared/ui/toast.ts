import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { PrefsService } from '../../core/prefs.service';
import { Icon } from './icon';

export interface Toast {
  id: number;
  ton: 'ok' | 'danger' | 'info';
  titre: string;
  texte?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  afficher(titre: string, texte?: string, ton: Toast['ton'] = 'ok'): void {
    const id = this.nextId++;
    this.toasts.update((l) => [...l, { id, ton, titre, texte }]);
    setTimeout(() => this.fermer(id), 5000);
  }

  fermer(id: number): void {
    this.toasts.update((l) => l.filter((t) => t.id !== id));
  }
}

@Component({
  selector: 'app-toasts',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="zone" role="status" aria-live="polite">
      @for (t of service.toasts(); track t.id) {
        <div class="toast" [class]="'toast t-' + t.ton" animate.leave="sortie">
          <app-icon [name]="t.ton === 'ok' ? 'succes' : t.ton === 'danger' ? 'erreur' : 'info'" />
          <div class="txt">
            <strong>{{ p.t(t.titre) }}</strong>
            @if (t.texte) {
              <span>{{ p.t(t.texte) }}</span>
            }
          </div>
          <button
            type="button"
            class="x"
            (click)="service.fermer(t.id)"
            [attr.aria-label]="p.t('Fermer le message')"
          >
            <app-icon name="fermer" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .zone {
      position: fixed;
      z-index: 90;
      inset-block-end: 24px;
      inset-inline-end: 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(380px, calc(100vw - 32px));
    }
    .toast {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      padding: 14px 12px 14px 16px;
      background: var(--inverse-bg);
      color: var(--inverse-fg);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-3);
      animation: entree var(--dur-2) var(--ease-out);
    }
    /* La sortie glisse vers le bord et dure moins longtemps que l’entrée. */
    .toast.sortie {
      animation: sortie var(--dur-1) var(--ease-in) forwards;
    }
    .toast > app-icon {
      width: 22px;
      height: 22px;
      color: var(--inverse-accent);
      margin-top: 1px;
    }
    .t-danger > app-icon {
      color: var(--inverse-danger);
    }
    .txt {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: var(--fs-ui);
    }
    .txt span {
      opacity: 0.85;
      font-size: var(--fs-sm);
    }
    .x {
      width: 32px;
      height: 32px;
      border: none;
      background: transparent;
      color: inherit;
      border-radius: var(--r-sm);
      display: grid;
      place-items: center;
      cursor: pointer;
      opacity: 0.8;
    }
    .x:hover {
      opacity: 1;
      background: var(--inverse-hover);
    }
    .x app-icon {
      width: 18px;
      height: 18px;
    }
    @keyframes entree {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.98);
      }
    }
    @keyframes sortie {
      to {
        opacity: 0;
        transform: translateX(24px);
      }
    }
    :host-context([dir='rtl']) .toast.sortie {
      animation-name: sortie-rtl;
    }
    @keyframes sortie-rtl {
      to {
        opacity: 0;
        transform: translateX(-24px);
      }
    }
    @media (max-width: 720px) {
      .zone {
        inset-block-end: 88px;
        inset-inline-end: 16px;
      }
    }
  `,
})
export class Toasts {
  readonly p = inject(PrefsService);
  readonly service = inject(ToastService);
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { PrefsService } from '../../core/prefs.service';
import { Icon } from './icon';

@Component({
  selector: 'app-modal',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // title est une entrée du composant : sans ceci, le texte français resterait en infobulle native.
  host: { '(click)': 'clicFond($event)', '[attr.title]': 'null' },
  template: `
    <dialog
      #dlg
      [attr.aria-labelledby]="id + '-t'"
      [class.danger]="tone() === 'danger'"
      (close)="open.set(false)"
    >
      <div class="panel">
        <header>
          @if (tone() === 'danger') {
            <span class="ic"><app-icon name="attention" /></span>
          }
          <div class="titres">
            <h2 [id]="id + '-t'">{{ p.t(title()) }}</h2>
            @if (description()) {
              <p>{{ p.t(description()) }}</p>
            }
          </div>
          <button
            type="button"
            class="x"
            (click)="open.set(false)"
            [attr.aria-label]="p.t('Fermer la fenêtre')"
          >
            <app-icon name="fermer" />
          </button>
        </header>
        <div class="body"><ng-content /></div>
        <footer><ng-content select="[slot=footer]" /></footer>
      </div>
    </dialog>
  `,
  styles: `
    /* Entrée et sortie animées sans JavaScript : l’état fermé sert de point de départ
       (@starting-style) et de point d’arrivée ; la sortie est plus courte que l’entrée. */
    dialog {
      padding: 0;
      border: none;
      background: transparent;
      max-width: min(560px, calc(100vw - 32px));
      width: 100%;
      color: var(--text);
      opacity: 0;
      transform: translateY(8px) scale(0.98);
      transition:
        opacity var(--dur-1) var(--ease-in),
        transform var(--dur-1) var(--ease-in),
        overlay var(--dur-1) allow-discrete,
        display var(--dur-1) allow-discrete;
    }
    dialog[open] {
      opacity: 1;
      transform: none;
      transition-duration: var(--dur-2);
      transition-timing-function: var(--ease-out);
    }
    @starting-style {
      dialog[open] {
        opacity: 0;
        transform: translateY(8px) scale(0.98);
      }
    }
    dialog::backdrop {
      background: var(--overlay);
      backdrop-filter: blur(2px);
      opacity: 0;
      transition:
        opacity var(--dur-1) ease,
        overlay var(--dur-1) allow-discrete,
        display var(--dur-1) allow-discrete;
    }
    dialog[open]::backdrop {
      opacity: 1;
      transition-duration: var(--dur-2);
    }
    @starting-style {
      dialog[open]::backdrop {
        opacity: 0;
      }
    }
    .panel {
      background: var(--surface);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-3);
      border: 1px solid var(--border);
    }
    header {
      display: flex;
      gap: 14px;
      align-items: flex-start;
      padding: 24px 24px 0;
    }
    .ic {
      width: 44px;
      height: 44px;
      flex: none;
      border-radius: var(--r-md);
      display: grid;
      place-items: center;
      background: var(--danger-bg);
      color: var(--danger-fg);
    }
    .ic app-icon {
      width: 22px;
      height: 22px;
    }
    .titres {
      flex: 1;
      min-width: 0;
    }
    h2 {
      font-size: var(--fs-lg);
    }
    .titres p {
      color: var(--text-muted);
      margin-top: 6px;
    }
    .x {
      width: 40px;
      height: 40px;
      flex: none;
      border: none;
      border-radius: var(--r-md);
      background: transparent;
      color: var(--text-muted);
      display: grid;
      place-items: center;
      cursor: pointer;
      transition:
        background-color var(--dur-1) ease,
        color var(--dur-1) ease;
    }
    .x:hover {
      background: var(--surface-2);
      color: var(--text-strong);
    }
    .x app-icon {
      width: 20px;
      height: 20px;
    }
    .body {
      padding: 20px 24px;
    }
    .body:empty {
      padding: 8px;
    }
    footer ::ng-deep > [slot='footer'] {
      display: contents;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      padding: 16px 24px 24px;
      flex-wrap: wrap;
    }
    @media (max-width: 720px) {
      footer {
        flex-direction: column-reverse;
      }
      footer ::ng-deep .btn {
        width: 100%;
      }
    }
  `,
})
export class Modal {
  readonly p = inject(PrefsService);
  private static compteur = 0;
  readonly id = `modal-${++Modal.compteur}`;

  readonly open = model(false);
  readonly title = input.required<string>();
  readonly description = input('');
  readonly tone = input<'default' | 'danger'>('default');
  readonly closed = output<void>();

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    effect(() => {
      const d = this.dlg().nativeElement;
      if (this.open() && !d.open) d.showModal();
      if (!this.open() && d.open) {
        d.close();
        this.closed.emit();
      }
    });
  }

  clicFond(e: MouseEvent): void {
    if (e.target === this.dlg().nativeElement) this.open.set(false);
  }
}

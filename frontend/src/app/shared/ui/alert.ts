import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PrefsService } from '../../core/prefs.service';
import { Icon } from './icon';

const ICONES = { info: 'info', ok: 'succes', warn: 'attention', danger: 'erreur' } as const;

@Component({
  selector: 'app-alert',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // title est une entrée du composant : sans ceci, le texte français resterait en infobulle native.
  host: { '[attr.role]': "tone() === 'danger' ? 'alert' : null", '[attr.title]': 'null' },
  template: `
    <div [class]="'alert alert-' + tone()" [class.stacked]="stacked()">
      <app-icon [name]="icone()" />
      <div class="alert-body">
        @if (title()) {
          <strong>{{ p.t(title()) }}</strong>
        }
        <ng-content />
      </div>
      <div class="alert-action"><ng-content select="[slot=action]" /></div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .alert-action:empty {
      display: none;
    }
    .stacked {
      flex-wrap: wrap;
      row-gap: 4px;
    }
    .stacked .alert-action {
      flex-basis: 100%;
      margin-inline-start: 32px;
    }
  `,
})
export class Alert {
  readonly p = inject(PrefsService);
  readonly tone = input<'info' | 'ok' | 'warn' | 'danger'>('info');
  readonly title = input('');
  readonly icon = input<string | null>(null);
  readonly stacked = input(false);
  readonly icone = computed(() => this.icon() ?? ICONES[this.tone()]);
}

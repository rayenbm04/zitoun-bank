import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { PrefsService } from '../../core/prefs.service';
import { Icon } from './icon';

@Component({
  selector: 'app-field',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'field', '[class.invalid]': '!!error()' },
  template: `
    <label [attr.for]="for()"
      >{{ p.t(label()) }}
      @if (optional()) {
        <span class="opt"> ({{ p.t('facultatif') }})</span>
      }
    </label>
    <ng-content />
    @if (error()) {
      <span class="error" [id]="for() + '-msg'" animate.enter="apparait"
        ><app-icon name="erreur" />{{ p.t(error()!) }}</span
      >
    } @else if (hint()) {
      <span class="hint" [id]="for() + '-msg'">{{ p.t(hint()) }}</span>
    }
  `,
  styles: `
    .opt {
      font-weight: 400;
      color: var(--text-muted);
    }
    .apparait {
      animation: apparait var(--dur-2) var(--ease-out);
    }
    @keyframes apparait {
      from {
        opacity: 0;
        transform: translateY(-4px);
      }
    }
  `,
})
export class Field {
  readonly p = inject(PrefsService);
  readonly label = input.required<string>();
  readonly for = input.required<string>();
  readonly hint = input('');
  readonly error = input<string | null>(null);
  readonly optional = input(false);
}

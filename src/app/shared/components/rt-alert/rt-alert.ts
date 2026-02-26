import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  computed,
} from '@angular/core';

export type RtAlertVariant = 'info' | 'success' | 'warning' | 'danger' | 'accent';

@Component({
  selector: 'rt-alert',
  standalone: true,
  template: `
    <div [class]="alertClasses()" role="alert" aria-live="polite">
      <div class="rt-alert__content">
        @if (title()) {
          <strong class="rt-alert__title">{{ title() }}</strong>
        }
        <div class="rt-alert__body">
          <ng-content />
        </div>
      </div>
      @if (dismissible()) {
        <button
          class="rt-alert__close"
          (click)="dismissed.emit()"
          aria-label="Cerrar alerta"
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      }
    </div>
  `,
  styleUrl: './rt-alert.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtAlert {
  readonly variant = input<RtAlertVariant>('info');
  readonly title = input<string>('');
  readonly dismissible = input(false);
  readonly dismissed = output<void>();

  protected readonly alertClasses = computed(() => {
    return `rt-alert rt-alert--${this.variant()}`;
  });
}

import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
  booleanAttribute,
} from '@angular/core';

/** Variantes visuales del botón */
export type RtButtonVariant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';

/** Tamaños del botón */
export type RtButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'rt-button, button[rt-button]',
  standalone: true,
  template: `
    <button
      [type]="type()"
      [disabled]="disabled() || loading()"
      [class]="buttonClasses()"
      [attr.aria-busy]="loading() || null"
      [attr.aria-disabled]="disabled() || null"
    >
      @if (loading()) {
        <span class="rt-btn__spinner" aria-hidden="true"></span>
      }
      <ng-content />
    </button>
  `,
  styleUrl: './rt-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.rt-btn-host]': 'true',
    '[class.is-loading]': 'loading()',
    '[class.is-disabled]': 'disabled()',
    '[class.is-full-width]': 'fullWidth()',
  },
})
export class RtButton {
  readonly variant = input<RtButtonVariant>('primary');
  readonly size = input<RtButtonSize>('md');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly fullWidth = input(false, { transform: booleanAttribute });
  readonly type = input<'button' | 'submit' | 'reset'>('button');

  protected readonly buttonClasses = computed(() => {
    const classes = ['rt-btn', `rt-btn--${this.variant()}`, `rt-btn--${this.size()}`];
    if (this.fullWidth()) classes.push('rt-btn--full');
    if (this.loading()) classes.push('rt-btn--loading');
    return classes.join(' ');
  });
}

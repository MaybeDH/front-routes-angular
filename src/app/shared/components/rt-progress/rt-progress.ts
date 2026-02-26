import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
} from '@angular/core';

export type RtProgressVariant = 'primary' | 'success' | 'warning' | 'danger' | 'accent';
export type RtProgressSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'rt-progress',
  standalone: true,
  template: `
    <div
      [class]="trackClasses()"
      role="progressbar"
      [attr.aria-valuenow]="clampedValue()"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-label]="'Progreso: ' + clampedValue() + '%'"
    >
      <div
        [class]="barClasses()"
        [style.width.%]="clampedValue()"
      ></div>
    </div>
  `,
  styleUrl: './rt-progress.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtProgress {
  readonly value = input(0);
  readonly variant = input<RtProgressVariant>('primary');
  readonly size = input<RtProgressSize>('md');
  readonly animated = input(false);

  protected readonly clampedValue = computed(() =>
    Math.min(100, Math.max(0, this.value()))
  );

  protected readonly trackClasses = computed(() => {
    return `rt-progress rt-progress--${this.size()}`;
  });

  protected readonly barClasses = computed(() => {
    const classes = ['rt-progress__bar', `rt-progress__bar--${this.variant()}`];
    if (this.animated()) classes.push('rt-progress__bar--animated');
    return classes.join(' ');
  });
}

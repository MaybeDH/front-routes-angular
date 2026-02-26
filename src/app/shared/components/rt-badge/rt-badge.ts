import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
} from '@angular/core';

export type RtBadgeVariant = 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
export type RtBadgeSize = 'sm' | 'md';

@Component({
  selector: 'rt-badge',
  standalone: true,
  template: `
    <span [class]="badgeClasses()">
      <ng-content />
    </span>
  `,
  styleUrl: './rt-badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtBadge {
  readonly variant = input<RtBadgeVariant>('primary');
  readonly size = input<RtBadgeSize>('md');

  protected readonly badgeClasses = computed(() => {
    return `rt-badge rt-badge--${this.variant()} rt-badge--${this.size()}`;
  });
}

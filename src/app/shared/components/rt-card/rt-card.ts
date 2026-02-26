import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
} from '@angular/core';

export type RtCardVariant = 'default' | 'static' | 'accent';

@Component({
  selector: 'rt-card',
  standalone: true,
  template: `
    <div [class]="cardClasses()">
      @if (hasHeader()) {
        <div class="rt-card__header" [class.rt-card__header--accent]="variant() === 'accent'">
          <ng-content select="[card-header]" />
        </div>
      }
      <div class="rt-card__body">
        <ng-content />
      </div>
      @if (hasFooter()) {
        <div class="rt-card__footer">
          <ng-content select="[card-footer]" />
        </div>
      }
    </div>
  `,
  styleUrl: './rt-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtCard {
  readonly variant = input<RtCardVariant>('default');
  readonly hasHeader = input(false);
  readonly hasFooter = input(false);

  protected readonly cardClasses = computed(() => {
    return `rt-card rt-card--${this.variant()}`;
  });
}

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
  templateUrl: './rt-card.html',
  styleUrl: './rt-card.css',
  host: { class: 'block' },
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

import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  computed,
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

export type RtAlertVariant = 'info' | 'success' | 'warning' | 'danger' | 'accent';

@Component({
  selector: 'rt-alert',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './rt-alert.html',
  styleUrl: './rt-alert.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtAlert {
  protected readonly X = X;
  readonly variant = input<RtAlertVariant>('info');
  readonly title = input<string>('');
  readonly dismissible = input(false);
  readonly dismissed = output<void>();

  protected readonly alertClasses = computed(() => {
    return `rt-alert rt-alert--${this.variant()}`;
  });
}

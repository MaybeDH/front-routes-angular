import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CircleCheckBig, CircleDashed, LucideAngularModule } from 'lucide-angular';
import { ExecuteSessionStop } from '../../../../../models/route-execution/dtos/response/execute-session';
export type StopStatus = 'completed' | 'active' | 'pending';

@Component({
  selector: 'app-stop-list-item',
  imports: [LucideAngularModule],
  templateUrl: './stop-list-item.html',
})
export class StopListItem {
  protected readonly CircleCheckBig = CircleCheckBig;
  protected readonly CircleDashed = CircleDashed;

  readonly stop = input.required<ExecuteSessionStop>();
  readonly status = input.required<StopStatus>();

  protected readonly containerClass = computed(() => {
    const s = this.status();
    if (s === 'completed') return 'bg-(--rt-bg-surface-secondary)';
    if (s === 'active') return 'bg-rt-accent-950 border border-rt-accent-400/50';
    return 'bg-(--rt-bg-surface-secondary) opacity-60';
  });

  protected readonly nameClass = computed(() => {
    const s = this.status();
    if (s === 'completed') return 'text-rt-success-400';
    if (s === 'active') return 'text-rt-accent-400';
    return 'rt-text-secondary';
  });
}

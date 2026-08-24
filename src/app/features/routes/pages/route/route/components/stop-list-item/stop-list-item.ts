import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  CircleCheckBig,
  CircleDashed,
  Circle,
  MapPin,
  LucideAngularModule,
} from 'lucide-angular';
import { ExecuteSessionStop } from '../../../../../models/route-execution/dtos/response/execute-session';

export type StopDisplayState = 'completed' | 'skipped' | 'active' | 'pending';

interface StopVisual {
  icon: typeof Circle;
  iconClass: string;
  containerClass: string;
  textClass: string;
  label: string | null;
}

const STOP_VISUALS: Record<StopDisplayState, StopVisual> = {
  completed: {
    icon: CircleCheckBig,
    iconClass: 'text-rt-success-400',
    containerClass: 'border-rt-success-500/30 bg-rt-success-950/30',
    textClass: 'rt-text-secondary',
    label: null,
  },
  skipped: {
    icon: CircleDashed,
    iconClass: 'text-rt-neutral-500',
    containerClass: 'border-(--rt-border-default) bg-(--rt-bg-surface) opacity-60',
    textClass: 'rt-text-muted line-through decoration-rt-neutral-600',
    label: 'Omitida',
  },
  active: {
    icon: MapPin,
    iconClass: 'text-rt-accent-400',
    containerClass: 'border-rt-accent-400/50 bg-rt-accent-950/40 shadow-[0_0_12px_rgba(250,204,21,0.15)]',
    textClass: 'rt-text-primary font-semibold',
    label: 'En curso',
  },
  pending: {
    icon: Circle,
    iconClass: 'rt-text-muted',
    containerClass: 'border-(--rt-border-default) bg-(--rt-bg-surface)',
    textClass: 'rt-text-secondary',
    label: null,
  },
};

@Component({
  selector: 'app-stop-list-item',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rt-secondary-400"
      [class]="visual().containerClass"
      [class.cursor-pointer]="clickable()"
      [class.hover:border-rt-secondary-400]="clickable()"
      [attr.role]="clickable() ? 'button' : null"
      [attr.tabindex]="clickable() ? 0 : null"
      [attr.aria-label]="canJumpTo() ? 'Ir a ' + stop().name + ', fuera de orden' : null"
      (click)="onItemClick()"
      (keydown.enter)="onItemClick()"
      (keydown.space)="onItemClick(); $event.preventDefault()"
    >
      <lucide-angular [img]="visual().icon" [size]="18" [class]="visual().iconClass" class="shrink-0" />

      <div class="flex-1 min-w-0">
        <p class="text-sm truncate" [class]="visual().textClass">{{ stop().name }}</p>
        <p class="text-xs rt-text-muted truncate">{{ stop().address }}</p>
      </div>

      <div class="flex flex-col items-end gap-0.5 shrink-0">
        <span class="text-xs font-mono rt-text-muted">#{{ stop().stopOrder }}</span>
        @if (visual().label) {
          <span class="text-[10px] font-medium" [class]="visual().iconClass">
            {{ visual().label }}
          </span>
        }
      </div>
    </div>
  `,
})
export class StopListItem {
  readonly stop = input.required<ExecuteSessionStop>();
  readonly status = input.required<StopDisplayState>();
  /** Si la parada omitida puede reintentarse (ver punto 2) */
  readonly revisitable = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly visual = computed(() => STOP_VISUALS[this.status()]);

  // Emite cuando el usuario toca una parada omitida para reintentarla
  readonly revisit = /* output<string>() */ null as any; // ver nota de wiring abajo

  /** Emite cuando el usuario toca una parada pendiente para saltar el orden y activarla. */
  readonly jumpTo = output<string>();

  protected readonly canJumpTo = computed(() => !this.disabled() && this.status() === 'pending');
  protected readonly clickable = computed(() => this.revisitable() || this.canJumpTo());

  protected onItemClick(): void {
    if (this.revisitable()) {
      this.revisit.emit(this.stop().id);
      return;
    }
    if (this.canJumpTo()) {
      this.jumpTo.emit(this.stop().id);
    }
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { Shuffle, MapPin, GripVertical, TriangleAlert } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular/src/icons';
import { RtButton } from '../../../../../../../../shared/components/rt-button/rt-button';
import { RtProgress } from '../../../../../../../../shared/components/rt-progress/rt-progress';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-optimize-loading-modal',
  imports: [LucideAngularModule, RtButton, RtProgress, DecimalPipe],
  templateUrl: './optimize-loading-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OptimizeLoadingModal implements OnDestroy {
  //#region IO
  /** El padre lo pone en true cuando la carga real (OSRM) terminó. */
  readonly done = input<boolean>(false);
  protected readonly closed = output<void>();
  //#endregion

  //#region Icons
  protected readonly Shuffle = Shuffle;
  protected readonly MapPin = MapPin;
  protected readonly GripVertical = GripVertical;
  protected readonly TriangleAlert = TriangleAlert;
  //#endregion

  //#region State
  /** Animación decorativa mientras se espera (sube hasta 90% y se detiene). */
  private readonly animatedProgress = signal(0);

  /** Progress mostrado: 100 en cuanto termina la carga real, si no la animación. */
  protected readonly progress = computed(() =>
    this.done() ? 100 : this.animatedProgress(),
  );

  private readonly interval: ReturnType<typeof setInterval>;

  constructor() {
    // Simula progreso indeterminado hasta que el padre señalice que terminó.
    this.interval = setInterval(() => {
      this.animatedProgress.update((v) => {
        if (v >= 90) {
          clearInterval(this.interval);
          return 90;
        }
        return v + Math.random() * 12;
      });
    }, 400);

    // En cuanto la carga real termina, detenemos la animación.
    effect(() => {
      if (this.done()) {
        clearInterval(this.interval);
      }
    });
  }
  //#endregion

  //#region Actions
  protected close(): void {
    this.closed.emit();
  }
  //#endregion

  ngOnDestroy(): void {
    clearInterval(this.interval);
  }
}
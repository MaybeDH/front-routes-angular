import { ChangeDetectionStrategy, Component, inject, signal, effect, output } from '@angular/core';
import { DialogRef } from '../../../../../../../../shared/dialog/dialog-ref';
import { Shuffle, MapPin, GripVertical, TriangleAlert } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular/src/icons';
import { RtButton } from '../../../../../../../../shared/components/rt-button/rt-button';
import { RtProgress } from '../../../../../../../../shared/components/rt-progress/rt-progress';
import { CommonModule, DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-optimize-loading-modal',
  imports: [LucideAngularModule, RtButton, RtProgress, DecimalPipe],
  templateUrl: './optimize-loading-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OptimizeLoadingModal {
  protected readonly closed = output<void>();
  //#region Icons
  protected readonly Shuffle = Shuffle;
  protected readonly MapPin = MapPin;
  protected readonly GripVertical = GripVertical;
  protected readonly TriangleAlert = TriangleAlert;
  //#endregion

  //#region State
  protected readonly progress = signal(0);
  protected readonly isDone = signal(false);

  constructor() {
    // Simula progreso indeterminado hasta que el padre señalice que terminó
    const interval = setInterval(() => {
      this.progress.update((v) => {
        if (v >= 90) {
          clearInterval(interval);
          return 90;
        }
        return v + Math.random() * 12;
      });
    }, 400);

    effect(() => {
      if (this.isDone()) {
        this.progress.set(100);
        clearInterval(interval);
      }
    });
  }
  //#endregion

  //#region Actions
  protected close(): void {
    this.closed.emit();
    // quitar dialogRef si no se usa como diálogo real
  }
  //#endregion
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../../../../../../core/offline/offline-disabled.directive';
import { DIALOG_DATA } from '../../../../../../../../../shared/dialog/dialog.tokens';
import { DialogRef } from '../../../../../../../../../shared/dialog/dialog-ref';
import { XIcon, LucideAngularModule } from 'lucide-angular';
import { RouteExecutionService } from '../../../../../../../services/route-execution.service';
import { RtInput } from '../../../../../../../../../shared/components/rt-input/rt-input';
import { RtTextarea } from '../../../../../../../../../shared/components/rt-textarea/rt-textarea';
import { form, FormField, required } from '@angular/forms/signals';
import { RtButton } from '../../../../../../../../../shared/components/rt-button/rt-button';
import { ToastService } from '../../../../../../../../../core/services/toast.service';

@Component({
  selector: 'app-add-note-dialog',
  imports: [OfflineDisabled, LucideAngularModule, RtTextarea, FormField, RtButton],
  templateUrl: './add-note-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddNoteDialog {
  readonly data = inject<{ routeExecutionId: string }>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<{ ok: boolean }>>(DialogRef);

  private readonly routeExecutionService = inject(RouteExecutionService);
  private readonly toast = inject(ToastService);

  readonly XIcon = XIcon;

  protected model = signal({
    notes: '',
  });
  protected noteForm = form(this.model, (path) => {
    required(path.notes, { message: 'Las notas son requeridas' });

    // disabled(path.notes, () => this.isNotesAvailable());
  });
  protected readonly saving = signal(false);

  protected save() {
    this.saving.set(true);

    this.routeExecutionService
      .updateRouteExecutionNotes(this.data.routeExecutionId, this.model().notes)
      .subscribe({
        next: () => {
          this.dialogRef.close({ ok: true });
          this.toast.success('Nota guardada correctamente');
        },
        error: (err) => {
          this.saving.set(false);
          this.dialogRef.close({ ok: false });
          this.toast.error(
            'Error al guardar la nota',
            err?.message || 'Ocurrió un error inesperado',
          );
          console.warn(err);
        },
      });
  }
}

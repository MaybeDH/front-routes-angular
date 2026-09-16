import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA } from '../dialog.tokens';
import { DialogRef } from '../dialog-ref';
import { ConfirmDialogData, DialogVariant } from '../dialog.models';
import { RtButton } from '../../components/rt-button/rt-button';

@Component({
  selector: 'rt-confirmation-dialog',
  standalone: true,
  imports: [RtButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rt-confirm">
      <div class="rt-confirm__header">
        <h2 class="rt-confirm__title">{{ data.title }}</h2>
      </div>

      <div class="rt-confirm__body">
        <p class="rt-confirm__message">{{ data.message }}</p>
      </div>

      <div class="rt-confirm__footer">
        <button rt-button variant="ghost" (click)="dialogRef.close(false)">
          {{ data.cancelText ?? 'Cancelar' }}
        </button>
        <button
          rt-button
          [variant]="data.variant === DialogVariant.Danger ? 'danger' : 'primary'"
          (click)="dialogRef.close(true)"
        >
          {{ data.confirmText ?? 'Confirmar' }}
        </button>
      </div>
    </div>
  `,
  styleUrl: './confirmation-dialog.component.css',
})
export class ConfirmationDialogComponent {
  protected readonly DialogVariant = DialogVariant;

  readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
}

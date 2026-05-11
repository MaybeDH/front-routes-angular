import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../../core/services/toast.service';
import { ToastItem } from '../toast-item';

@Component({
  selector: 'rt-toast-container',
  imports: [ToastItem],
  styleUrl: './toast-container.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toast-container.html',
})
export class ToastContainer {
  // #region Dependencies

  readonly #toastService = inject(ToastService);

  // #endregion

  // #region State

  readonly toasts = this.#toastService.toasts;

  // #endregion

  // #region Actions

  dismiss(id: string): void {
    this.#toastService.dismiss(id);
  }

  // #endregion
}

import {
  Component,
  DestroyRef,
  Type,
  ViewContainerRef,
  afterNextRender,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { DialogRef } from '../dialog-ref';
import { DialogConfig } from '../dialog.models';

@Component({
  selector: 'rt-dialog-container',
  standalone: true,
  template: `
    <dialog #dialogEl>
      <ng-container #outlet />
    </dialog>
  `,
  styleUrl: './dialog-container.component.css',
  host: {
    class: 'fixed inset-0 z-50 flex items-center justify-center',
    '(document:keydown.escape)': 'dialogRef.close()',
  },
})
export class DialogContainerComponent {
  readonly contentType = input.required<Type<unknown>>();
  readonly config = input<DialogConfig>({});

  private readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });
  private readonly dialogEl = viewChild.required<{ nativeElement: HTMLDialogElement }>('dialogEl');

  protected readonly dialogRef = inject(DialogRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.outlet().createComponent(this.contentType());
      this.dialogEl().nativeElement.showModal();
      this.registerNativeListeners();
    });
  }

  private registerNativeListeners(): void {
    const el = this.dialogEl().nativeElement;

    const onCancel = (event: Event): void => {
      if (this.config().disableClose) {
        event.preventDefault();
      }
    };

    const onClose = (): void => {
      this.dialogRef.close();
    };

    const onBackdropClick = (event: MouseEvent): void => {
      if (event.target === el && !this.config().disableClose) {
        this.dialogRef.close();
      }
    };

    el.addEventListener('cancel', onCancel);
    el.addEventListener('close', onClose);
    el.addEventListener('click', onBackdropClick);

    this.destroyRef.onDestroy(() => {
      el.removeEventListener('cancel', onCancel);
      el.removeEventListener('close', onClose);
      el.removeEventListener('click', onBackdropClick);
    });
  }
}

import {
  ApplicationRef,
  EmbeddedViewRef,
  EnvironmentInjector,
  Injectable,
  Type,
  createComponent,
  createEnvironmentInjector,
  inject,
  inputBinding,
  signal,
} from '@angular/core';
import { DIALOG_DATA } from './dialog.tokens';
import { DialogRef } from './dialog-ref';
import { ConfirmDialogData, DialogConfig } from './dialog.models';
import { DialogContainerComponent } from './dialog-container/dialog-container.component';
import { ConfirmationDialogComponent } from './confirmation-dialog/confirmation-dialog.component';

@Injectable({ providedIn: 'root' })
export class DialogService {
  readonly #appRef = inject(ApplicationRef);
  readonly #envInjector = inject(EnvironmentInjector);

  open<TData, TResult>(component: Type<unknown>, config?: DialogConfig<TData>): DialogRef<TResult> {
    const dialogRef = new DialogRef<TResult>();

    // Scoped injector per dialog instance
    const dialogInjector = createEnvironmentInjector(
      [
        { provide: DIALOG_DATA, useValue: config?.data ?? null },
        { provide: DialogRef, useValue: dialogRef },
      ],
      this.#envInjector,
      'DialogScope',
    );

    const containerRef = createComponent(DialogContainerComponent, {
      environmentInjector: dialogInjector,
      bindings: [
        inputBinding('contentType', signal(component)),
        inputBinding('config', signal(config ?? {})),
      ],
    });

    this.#appRef.attachView(containerRef.hostView);
    const hostNode = (containerRef.hostView as EmbeddedViewRef<unknown>)
      .rootNodes[0] as HTMLElement;
    document.body.appendChild(hostNode);

    dialogRef._setDestroyFn(() => {
      this.#appRef.detachView(containerRef.hostView);
      containerRef.destroy();
      hostNode.remove();
      dialogInjector.destroy();
    });

    return dialogRef;
  }

  confirm(data: ConfirmDialogData): DialogRef<boolean> {
    return this.open<ConfirmDialogData, boolean>(ConfirmationDialogComponent, {
      data,
      disableClose: true,
    });
  }
}

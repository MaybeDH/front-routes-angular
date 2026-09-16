import { Injectable, Type, inject } from '@angular/core';
import { OverlayEngine } from '../overlay-engine.service';
import { OverlayRef } from '../overlay-ref';
import { DIALOG_STACK_CONFIG, DialogStackOpenOptions } from './dialog-stack.config';
import { DialogStackContainerComponent } from './dialog-stack-container/dialog-stack-container.component';

@Injectable({ providedIn: 'root' })
export class DialogStackService {
  readonly #engine = inject(OverlayEngine);

  open<TData = unknown, TResult = unknown>(
    component: Type<unknown>,
    options?: DialogStackOpenOptions<TData>,
  ): OverlayRef<TResult> {
    const { data, ...config } = options ?? {};
    return this.#engine.open<TData, TResult>(DialogStackContainerComponent, component, {
      data,
      extraProviders: [{ provide: DIALOG_STACK_CONFIG, useValue: config }],
    });
  }
}

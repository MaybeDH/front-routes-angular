import { signal } from '@angular/core';

export class DialogRef<R = unknown> {
  readonly #result = signal<R | undefined>(undefined);
  readonly #isOpen = signal(true);
  #destroyFn: (() => void) | null = null;
  #onCloseFn: ((result: R | undefined) => void) | null = null;

  readonly result = this.#result.asReadonly();
  readonly isOpen = this.#isOpen.asReadonly();

  /** @internal — Called by DialogService after ComponentRef exists. */
  _setDestroyFn(fn: () => void): void {
    this.#destroyFn = fn;
  }

  onClose(fn: (result: R | undefined) => void): void {
    this.#onCloseFn = fn;
  }

  close(result?: R): void {
    if (!this.#isOpen()) return;
    this.#isOpen.set(false);
    this.#result.set(result);
    this.#onCloseFn?.(result);
    this.#destroyFn?.();
  }
}

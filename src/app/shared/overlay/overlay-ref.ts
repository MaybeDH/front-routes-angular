import { signal } from '@angular/core';

export class OverlayRef<R = unknown> {
  readonly #result = signal<R | undefined>(undefined);
  readonly #isOpen = signal(true);
  #destroyFn: (() => void) | null = null;
  #onCloseFn: ((result: R | undefined) => void) | null = null;

  readonly result = this.#result.asReadonly();
  readonly isOpen = this.#isOpen.asReadonly();

  /** @internal */
  _setDestroyFn(fn: () => void): void {
    this.#destroyFn = fn;
  }

  onClose(fn: (result: R | undefined) => void): this {
    this.#onCloseFn = fn;
    return this;
  }

  close(result?: R): void {
    if (!this.#isOpen()) return;
    this.#isOpen.set(false);
    this.#result.set(result);
    this.#onCloseFn?.(result);
    this.#destroyFn?.();
  }
}

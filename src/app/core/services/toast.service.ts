import { Injectable, signal } from '@angular/core';
import { Toast } from '../models/toasts';

const DEFAULT_DURATION = 4000;

@Injectable({ providedIn: 'root' })
export class ToastService {
  // #region State

  readonly toasts = signal<Toast[]>([]);

  // #endregion

  // #region Actions

  success(title: string, description?: string, duration?: number): string {
    return this.#add({ type: 'success', title, description, duration });
  }

  error(title: string, description?: string, duration?: number): string {
    return this.#add({ type: 'error', title, description, duration });
  }

  warning(title: string, description?: string, duration?: number): string {
    return this.#add({ type: 'warning', title, description, duration });
  }

  info(title: string, description?: string, duration?: number): string {
    return this.#add({ type: 'info', title, description, duration });
  }

  dismiss(id: string): void {
    this.toasts.update((current) => current.filter((t) => t.id !== id));
  }

  // #endregion

  // #region Private

  #add(toast: Omit<Toast, 'id'>): string {
    const isDuplicate = this.toasts().some(
      (t) =>
        t.type === toast.type && t.title === toast.title && t.description === toast.description,
    );
    if (isDuplicate) return '';
    const id = crypto.randomUUID();
    this.toasts.update((current) => [...current, { ...toast, id }]);

    if (!toast.description) {
      setTimeout(() => this.dismiss(id), toast.duration ?? DEFAULT_DURATION);
    }

    return id;
  }

  // #endregion
}

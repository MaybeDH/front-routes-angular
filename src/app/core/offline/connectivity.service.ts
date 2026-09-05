import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/**
 * Single source of truth for online/offline state. Replaces what used to be
 * 3 independent copies of a `window` `online`/`offline` listener pair
 * scattered across execution.store.ts, colab-dashboard.ts, and the old
 * VisitQueueService.
 */
@Injectable({ providedIn: 'root' })
export class ConnectivityService {
  private readonly destroyRef = inject(DestroyRef);
  readonly isOnline = signal<boolean>(navigator.onLine);

  constructor() {
    const onOnline = () => this.isOnline.set(true);
    const onOffline = () => this.isOnline.set(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    });
  }
}

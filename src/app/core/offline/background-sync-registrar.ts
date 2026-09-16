import { Injectable } from '@angular/core';

declare global {
  interface ServiceWorkerRegistration {
    sync: {
      register(tag: string): Promise<void>;
      getTags(): Promise<string[]>;
    };
  }
  interface Window {
    SyncManager: unknown;
  }
}

const SYNC_TAG = 'flush-visit-queue';

/**
 * Wraps the Background Sync API registration. Background Sync is an
 * optimization — the queue is already persisted and will flush on the
 * `online` event regardless, so any registration failure is swallowed.
 */
@Injectable({ providedIn: 'root' })
export class BackgroundSyncRegistrar {
  async register(): Promise<void> {
    if (!('serviceWorker' in navigator) || !('SyncManager' in window)) return;

    try {
      const registration = await navigator.serviceWorker.ready;
      await registration.sync.register(SYNC_TAG);
    } catch {
      // Background Sync es una optimización. La cola ya está persistida y se
      // vaciará cuando vuelva la conexión mediante el listener `online`.
    }
  }
}

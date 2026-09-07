import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { VisitQueueRepository } from './visit-queue.repository';
import { VisitItemSender } from './visit-item-sender';
import { BackgroundSyncRegistrar } from './background-sync-registrar';
import { ConnectivityService } from './connectivity.service';
import { classifyOutcome, type SendFailure } from './visit-queue-retry-policy';
import {
  deriveQueueCounts,
  deriveStopSyncStatuses,
  hasUnsyncedWorkFor,
  resolveDependency,
} from './visit-queue-derivation';
import { AuthStore } from '../../store/auth.store';
import type { ItemStatus, QueueItem, QueueStopSyncStatus } from './visit-queue.types';

const MAX_RETRIES = 5;
const CLAIMED_BY = 'app';

/**
 * Orchestrates the offline queue: claim/flush loop, retry scheduling via
 * VisitQueueRetryPolicy, and the live signals the facade (VisitQueueService)
 * re-exposes to the UI. Composes repository + sender + retry-policy +
 * derivation + ConnectivityService — no IndexedDB/HTTP access of its own.
 */
@Injectable({ providedIn: 'root' })
export class VisitQueueSyncService {
  private readonly repository = inject(VisitQueueRepository);
  private readonly sender = inject(VisitItemSender);
  private readonly backgroundSync = inject(BackgroundSyncRegistrar);
  private readonly connectivity = inject(ConnectivityService);
  private readonly auth = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly pendingCount = signal(0);
  readonly isSyncing = signal(false);
  readonly failedCount = signal(0);
  readonly stopSyncStatuses = signal<ReadonlyMap<string, QueueStopSyncStatus>>(new Map());

  private isFlushing = false;
  /** Resolves when no flush is in flight. Callers that must not observe a
   *  half-drained queue (a route reload, say) await this first. */
  private inFlight: Promise<void> = Promise.resolve();

  constructor() {
    void this.refreshCounts().then(() => this.flush());

    effect(() => {
      if (this.connectivity.isOnline()) void this.flush();
    });

    const workerMessageHandler = (event: MessageEvent) => {
      if (event.data?.type === 'visit-queue-flushed') void this.refreshCounts();
    };
    navigator.serviceWorker?.addEventListener('message', workerMessageHandler);
    this.destroyRef.onDestroy(() => {
      navigator.serviceWorker?.removeEventListener('message', workerMessageHandler);
    });
  }

  /** Persists a queue item, registers background sync, and attempts an immediate flush. */
  async enqueue(item: QueueItem): Promise<void> {
    await this.repository.save(item);
    await this.refreshCounts();
    void this.backgroundSync.register();
    void this.flush();
  }

  /** Blocks until any in-flight flush finishes. */
  settled(): Promise<void> {
    return this.inFlight;
  }

  async hasUnsyncedWorkFor(executionId: string): Promise<boolean> {
    return hasUnsyncedWorkFor(await this.repository.getAllItems(), executionId);
  }

  /**
   * Attempts to send every claimable item, FIFO, one at a time.
   *
   * Two things beyond ordering happen per item, and both matter:
   *  - the item is CLAIMED atomically, so the service worker flushing the same
   *    database at the same moment cannot send it a second time;
   *  - its dependency is resolved, so a departure never goes out while its
   *    arrival is unsent (wait) or terminally failed (blocked).
   */
  async flush(): Promise<void> {
    if (this.isFlushing || !this.connectivity.isOnline()) return;
    this.isFlushing = true;

    const run = this.runFlush();
    this.inFlight = run;
    await run;
  }

  private async runFlush(): Promise<void> {
    try {
      const claimable = await this.repository.getClaimable();
      this.isSyncing.set(claimable.length > 0);

      for (const candidate of claimable) {
        // Re-read every pass: the item just sent may have unblocked this one,
        // or failed and blocked it.
        const snapshot = await this.repository.getAllItems();
        const verdict = resolveDependency(candidate, snapshot);

        if (verdict === 'wait') continue;
        if (verdict === 'blocked') {
          await this.repository.settle(candidate.queueId, 'blocked');
          await this.refreshCounts();
          continue;
        }

        if (!this.isOwnedByCurrentIdentity(candidate)) continue;

        const claimed = await this.repository.claim(candidate.queueId, CLAIMED_BY);
        if (!claimed) continue; // the worker got there first
        await this.refreshCounts();
        await this.sendItem(claimed);
      }
    } finally {
      this.isFlushing = false;
      await this.refreshCounts();
      this.isSyncing.set(false);
    }
  }

  /**
   * Queue items carry the identity that created them. Flushing someone else's
   * work under whoever is logged in now would file one collaborator's visits
   * against another's account, so it simply waits for its owner to come back.
   */
  private isOwnedByCurrentIdentity(item: QueueItem): boolean {
    return item.userId === this.auth.activeAccountId();
  }

  async retryFailed(): Promise<void> {
    const items = await this.repository.getAllItems();
    for (const item of items) {
      if (item.status !== 'error' && item.status !== 'blocked') continue;
      await this.repository.updateStatus(item.queueId, 'pending', 0);
    }
    await this.refreshCounts();
    await this.flush();
  }

  private async sendItem(item: QueueItem): Promise<void> {
    try {
      await this.sender.send(item);
      await this.updateStatus(item.queueId, 'done');
    } catch (error) {
      const decision = classifyOutcome(this.toSendOutcome(error), item.retryCount, MAX_RETRIES);

      if (decision.nextStatus === 'pending') {
        await this.updateStatus(item.queueId, 'pending', decision.retryCount);
        setTimeout(() => void this.flush(), decision.backoffMs);
      } else {
        await this.updateStatus(item.queueId, decision.nextStatus, decision.retryCount);
      }
    }
  }

  private toSendOutcome(error: unknown): SendFailure {
    if (error instanceof HttpErrorResponse && error.status !== 0) {
      return { kind: 'http-error', status: error.status };
    }
    return { kind: 'network-error' };
  }

  /** Recomputes counts after every single status transition (not just once per
   * flush) — this is what makes a stop's badge flip live, item by item. */
  private async updateStatus(
    queueId: string,
    status: ItemStatus,
    retryCount?: number,
  ): Promise<void> {
    await this.repository.updateStatus(queueId, status, retryCount);
    await this.refreshCounts();
  }

  private async refreshCounts(): Promise<void> {
    const items = await this.repository.getAllItems();
    const counts = deriveQueueCounts(items);
    this.pendingCount.set(counts.pendingCount);
    this.failedCount.set(counts.failedCount);
    this.stopSyncStatuses.set(deriveStopSyncStatuses(items));
  }
}

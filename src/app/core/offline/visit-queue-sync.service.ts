import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { VisitQueueRepository } from './visit-queue.repository';
import { VisitItemSender } from './visit-item-sender';
import { BackgroundSyncRegistrar } from './background-sync-registrar';
import { ConnectivityService } from './connectivity.service';
import { classifyOutcome, type SendFailure } from './visit-queue-retry-policy';
import { deriveQueueCounts, deriveStopSyncStatuses } from './visit-queue-derivation';
import type { ItemStatus, QueueItem, QueueStopSyncStatus } from './visit-queue.types';

const MAX_RETRIES = 5;

/**
 * Orchestrates the offline queue: flush loop, retry scheduling via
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
  private readonly destroyRef = inject(DestroyRef);

  readonly pendingCount = signal(0);
  readonly isSyncing = signal(false);
  readonly failedCount = signal(0);
  readonly stopSyncStatuses = signal<ReadonlyMap<string, QueueStopSyncStatus>>(new Map());

  private isFlushing = false;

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

  /** Attempts to send every pending item, FIFO, one at a time — preserves the
   * ordering fix that resolved the arrival/departure race (a departure must
   * never PATCH before its arrival's POST has created the visit server-side). */
  async flush(): Promise<void> {
    if (this.isFlushing || !navigator.onLine) return;
    this.isFlushing = true;

    try {
      const pending = await this.repository.getPending();
      this.isSyncing.set(pending.length > 0);

      for (const item of pending) {
        await this.sendItem(item);
      }
    } finally {
      this.isFlushing = false;
      await this.refreshCounts();
      this.isSyncing.set(false);
    }
  }

  async retryFailed(): Promise<void> {
    const items = await this.repository.getAllItems();
    await Promise.all(
      items
        .filter((item) => item.status === 'error')
        .map((item) => this.updateStatus(item.queueId, 'pending', 0)),
    );
    await this.flush();
  }

  private async sendItem(item: QueueItem): Promise<void> {
    await this.updateStatus(item.queueId, 'sending');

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

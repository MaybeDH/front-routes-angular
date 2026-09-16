import { Injectable, inject } from '@angular/core';
import { RoutesAppDbService } from './routes-app-db.service';
import { QUEUE_CLAIM_LEASE_MS, ROUTES_APP_STORES } from './routes-app-db.schema';
import type { ItemStatus, QueueItem } from './visit-queue.types';

/** Persistence only — no HTTP, no retry logic, no signals. */
@Injectable({ providedIn: 'root' })
export class VisitQueueRepository {
  private readonly db = inject(RoutesAppDbService);

  save(item: QueueItem): Promise<QueueItem> {
    return this.db.gateway.put(ROUTES_APP_STORES.VISIT_QUEUE, item);
  }

  getAllItems(): Promise<QueueItem[]> {
    return this.db.gateway.getAll<QueueItem>(ROUTES_APP_STORES.VISIT_QUEUE);
  }

  /**
   * Items a sender may attempt right now, oldest first.
   *
   * `sending` is included once its lease has expired. That is the whole
   * recovery story for a send interrupted by a killed tab or a recycled
   * service worker: without it those records match no query at all — not
   * `pending`, not `error` — and sit in the queue forever inflating the badge
   * that is supposed to drain.
   */
  async getClaimable(now = Date.now()): Promise<QueueItem[]> {
    const items = await this.getAllItems();
    return items
      .filter((item) => item.status === 'pending' || this.isAbandoned(item, now))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // FIFO
  }

  /**
   * Atomically takes ownership of one item, or refuses.
   *
   * Returns the claimed item on success and `undefined` when someone else got
   * there first. The read and the write happen inside ONE transaction, which
   * is what stops this tab and the service worker — both woken by the same
   * returning connection — from each deciding they own the same record and
   * sending it twice.
   */
  claim(queueId: string, by: string, now = Date.now()): Promise<QueueItem | undefined> {
    return this.db.gateway.mutate<QueueItem, QueueItem>(
      ROUTES_APP_STORES.VISIT_QUEUE,
      queueId,
      (current) => {
        if (!current) return undefined;
        const claimable = current.status === 'pending' || this.isAbandoned(current, now);
        if (!claimable) return undefined;

        const next: QueueItem = {
          ...current,
          status: 'sending',
          leaseUntil: now + QUEUE_CLAIM_LEASE_MS,
          claimedBy: by,
        };
        return { next, result: next };
      },
    );
  }

  /** Moves an item out of `sending` and drops its claim. */
  settle(queueId: string, status: ItemStatus, retryCount?: number): Promise<void> {
    return this.updateStatus(queueId, status, retryCount);
  }

  /** Single-transaction status write. Never leaves a stale lease behind. */
  async updateStatus(queueId: string, status: ItemStatus, retryCount?: number): Promise<void> {
    await this.db.gateway.mutate<QueueItem, true>(
      ROUTES_APP_STORES.VISIT_QUEUE,
      queueId,
      (current) => {
        if (!current) return undefined;
        const next: QueueItem = { ...current, status };
        if (retryCount !== undefined) next.retryCount = retryCount;
        if (status === 'sending') {
          next.leaseUntil = Date.now() + QUEUE_CLAIM_LEASE_MS;
        } else {
          delete next.leaseUntil;
          delete next.claimedBy;
        }
        return { next, result: true };
      },
    );
  }

  /** A claim nobody renewed. Its holder is gone. */
  private isAbandoned(item: QueueItem, now: number): boolean {
    return item.status === 'sending' && (item.leaseUntil ?? 0) <= now;
  }
}

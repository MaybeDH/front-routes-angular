import { Injectable, inject } from '@angular/core';
import { RoutesAppDbService } from './routes-app-db.service';
import { ROUTES_APP_STORES, VISIT_QUEUE_STATUS_INDEX } from './routes-app-db.schema';
import type { ItemStatus, QueueItem } from './visit-queue.types';

/** Persistence only — no HTTP, no retry logic, no signals. */
@Injectable({ providedIn: 'root' })
export class VisitQueueRepository {
  private readonly db = inject(RoutesAppDbService);

  save(item: QueueItem): Promise<QueueItem> {
    return this.db.gateway.put(ROUTES_APP_STORES.VISIT_QUEUE, item);
  }

  async getPending(): Promise<QueueItem[]> {
    const items = await this.db.gateway.getAllByIndex<QueueItem>(
      ROUTES_APP_STORES.VISIT_QUEUE,
      VISIT_QUEUE_STATUS_INDEX,
      'pending',
    );
    return [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // FIFO
  }

  getAllItems(): Promise<QueueItem[]> {
    return this.db.gateway.getAll<QueueItem>(ROUTES_APP_STORES.VISIT_QUEUE);
  }

  async updateStatus(queueId: string, status: ItemStatus, retryCount?: number): Promise<void> {
    const item = await this.db.gateway.get<QueueItem>(ROUTES_APP_STORES.VISIT_QUEUE, queueId);
    if (!item) return;
    item.status = status;
    if (retryCount !== undefined) item.retryCount = retryCount;
    await this.db.gateway.put(ROUTES_APP_STORES.VISIT_QUEUE, item);
  }
}

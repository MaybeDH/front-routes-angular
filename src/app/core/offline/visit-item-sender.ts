import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { VisitService } from '../../features/routes/services/visit.service';
import { environment } from '../../../environments/environment';
import type { QueueItem } from './visit-queue.types';

const ROUTE_EXECUTIONS_BASE = `${environment.baseUrl}/route-executions`;

type Handlers = {
  [K in QueueItem['type']]: (item: Extract<QueueItem, { type: K }>) => Promise<unknown>;
};

/**
 * Per-queue-item-type HTTP dispatch (Strategy, dictionary form). Adding a new
 * queue item type means adding one entry here — no existing branch to edit
 * or duplicate (Open/Closed).
 */
@Injectable({ providedIn: 'root' })
export class VisitItemSender {
  private readonly visitService = inject(VisitService);
  private readonly http = inject(HttpClient);

  private readonly handlers: Handlers = {
    arrival: (item) => this.visitService.createVisit(item.payload).toPromise(),
    departure: (item) =>
      this.visitService.registerDeparture(item.visitLocalId, item.payload).toPromise(),
    'route-status': (item) =>
      this.http
        .patch(`${ROUTE_EXECUTIONS_BASE}/${item.routeExecutionId}/status`, item.payload)
        .toPromise(),
  };

  async send(item: QueueItem): Promise<void> {
    // Safe: `handlers` is indexed by the same discriminant (`item.type`) that
    // narrows each entry's parameter type, so the two always agree at runtime
    // even though TS can't prove it through a dynamic index lookup.
    const handler = this.handlers[item.type] as (item: QueueItem) => Promise<unknown>;
    await handler(item);
  }
}

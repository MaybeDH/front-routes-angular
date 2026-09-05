import { Injectable, inject } from '@angular/core';
import {
  CreateVisitDto,
  RegisterDepartureDto,
} from '../../features/routes/models/visit/visit.model';
import { VisitQueueSyncService } from '../offline/visit-queue-sync.service';
import type {
  ArrivalQueueItem,
  DepartureQueueItem,
  RouteStatusQueueItem,
} from '../offline/visit-queue.types';

export type {
  ArrivalQueueItem,
  DepartureQueueItem,
  QueueItem,
  QueueStopSyncStatus,
  RouteStatusQueueItem,
} from '../offline/visit-queue.types';

/**
 * Facade (GoF) over the offline queue subsystem (core/offline/*): callers keep
 * this single injection point and public surface, while persistence, HTTP
 * dispatch, retry policy, and derivation live in dedicated collaborators.
 *
 * Cola offline-first para visitas: persiste en IndexedDB → sobrevive recargas
 * y modo avión. `localId` en el servidor garantiza idempotencia en reintentos.
 *
 * Uso:
 *   visitQueueService.enqueueArrival(dto)        → encola llegada
 *   visitQueueService.enqueueDeparture(id, dto)  → encola salida
 */
@Injectable({ providedIn: 'root' })
export class VisitQueueService {
  private readonly sync = inject(VisitQueueSyncService);

  readonly pendingCount = this.sync.pendingCount;
  readonly isSyncing = this.sync.isSyncing;
  readonly failedCount = this.sync.failedCount;
  readonly stopSyncStatuses = this.sync.stopSyncStatuses;

  /** Encola y envía una visita de llegada */
  enqueueArrival(dto: CreateVisitDto): Promise<void> {
    const item: ArrivalQueueItem = {
      queueId: crypto.randomUUID(),
      type: 'arrival',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      payload: dto,
    };
    return this.sync.enqueue(item);
  }

  /** Encola y envía un registro de salida */
  enqueueDeparture(visitLocalId: string, dto: RegisterDepartureDto): Promise<void> {
    const item: DepartureQueueItem = {
      queueId: crypto.randomUUID(),
      type: 'departure',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      visitLocalId,
      payload: dto,
    };
    return this.sync.enqueue(item);
  }

  /** Encola cambio de status de ejecución de ruta */
  enqueueRouteStatus(
    routeExecutionId: string,
    status: string,
    startTime?: string,
    notes?: string,
  ): Promise<void> {
    const now = new Date();
    const item: RouteStatusQueueItem = {
      queueId: crypto.randomUUID(),
      type: 'route-status',
      status: 'pending',
      retryCount: 0,
      createdAt: now.toISOString(),
      routeExecutionId,
      payload: {
        status,
        clientEndTime: now.toISOString(),
        clientDurationMinutes: startTime
          ? Math.round((now.getTime() - new Date(startTime).getTime()) / 60000)
          : undefined,
        notes,
      },
    };
    return this.sync.enqueue(item);
  }

  flush(): Promise<void> {
    return this.sync.flush();
  }

  retryFailed(): Promise<void> {
    return this.sync.retryFailed();
  }
}

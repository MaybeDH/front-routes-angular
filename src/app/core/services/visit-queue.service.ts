import { Injectable, inject } from '@angular/core';
import {
  CreateVisitDto,
  RegisterDepartureDto,
} from '../../features/routes/models/visit/visit.model';
import { VisitQueueSyncService } from '../offline/visit-queue-sync.service';
import { AuthStore } from '../../store/auth.store';
import type {
  ArrivalQueueItem,
  DepartureQueueItem,
  QueueItemOwner,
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
  private readonly auth = inject(AuthStore);

  readonly pendingCount = this.sync.pendingCount;
  readonly isSyncing = this.sync.isSyncing;
  readonly failedCount = this.sync.failedCount;
  readonly stopSyncStatuses = this.sync.stopSyncStatuses;

  /** Encola y envía una visita de llegada */
  enqueueArrival(dto: CreateVisitDto): Promise<void> {
    const item: ArrivalQueueItem = {
      ...this.newItemBase(),
      type: 'arrival',
      payload: dto,
    };
    return this.sync.enqueue(item);
  }

  /** Encola y envía un registro de salida */
  enqueueDeparture(visitLocalId: string, dto: RegisterDepartureDto): Promise<void> {
    const item: DepartureQueueItem = {
      ...this.newItemBase(),
      type: 'departure',
      visitLocalId,
      payload: dto,
    };
    return this.sync.enqueue(item);
  }

  /**
   * Encola un cambio de estado de la ejecución de ruta.
   *
   * `startTime` sirve para dos cosas distintas según el estado: al ARRANCAR es
   * el instante que se reporta, y al FINALIZAR es la referencia contra la que
   * se mide la duración. Un `clientEndTime` en un arranque sería mentira, así
   * que solo viaja cuando la ruta efectivamente termina.
   */
  enqueueRouteStatus(
    routeExecutionId: string,
    status: string,
    startTime?: string,
    notes?: string,
  ): Promise<void> {
    const now = new Date();
    const isCompletion = status !== 'in_progress';

    const item: RouteStatusQueueItem = {
      ...this.newItemBase(),
      type: 'route-status',
      routeExecutionId,
      payload: {
        status,
        clientStartTime: isCompletion ? startTime : now.toISOString(),
        clientEndTime: isCompletion ? now.toISOString() : undefined,
        clientDurationMinutes:
          isCompletion && startTime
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

  /** Espera a que termine el vaciado en curso (si lo hay). */
  settled(): Promise<void> {
    return this.sync.settled();
  }

  /** ¿Queda trabajo sin sincronizar de esta ejecución? */
  hasUnsyncedWorkFor(executionId: string): Promise<boolean> {
    return this.sync.hasUnsyncedWorkFor(executionId);
  }

  retryFailed(): Promise<void> {
    return this.sync.retryFailed();
  }

  /**
   * Sella cada ítem con la identidad que lo creó. Se resuelve acá, en el punto
   * de encolado, y no al enviar: entre una cosa y la otra el usuario puede
   * haber cambiado de cuenta o de tenant, y el trabajo pertenece a quien lo
   * hizo, no a quien esté logueado cuando vuelva la señal.
   */
  private newItemBase(): QueueItemOwner & {
    queueId: string;
    status: 'pending';
    retryCount: number;
    createdAt: string;
  } {
    return {
      queueId: crypto.randomUUID(),
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      userId: this.auth.activeAccountId() ?? '',
      tenantId: this.auth.activeTenantId(),
    };
  }
}

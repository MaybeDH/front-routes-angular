import { inject, Injectable, DestroyRef, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { CreateVisitDto, RegisterDepartureDto } from '../../features/routes/models/visit/visit.model';
import { VisitService } from '../../features/routes/services/visit.service';
import { environment } from '../../../environments/environment';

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

// ── Tipos internos ────────────────────────────────────────────────────────────

type ItemStatus = 'pending' | 'sending' | 'done' | 'error';

interface BaseQueueItem {
  queueId: string;
  status: ItemStatus;
  retryCount: number;
  createdAt: string;
}

interface ArrivalQueueItem extends BaseQueueItem {
  type: 'arrival';
  payload: CreateVisitDto;
}

interface DepartureQueueItem extends BaseQueueItem {
  type: 'departure';
  visitLocalId: string;
  payload: RegisterDepartureDto;
}

interface RouteStatusQueueItem extends BaseQueueItem {
  type: 'route-status';
  routeExecutionId: string;
  payload: {
    status: string;
    clientEndTime?: string;
    clientDurationMinutes?: number;
    notes?: string;
  };
}

type QueueItem = ArrivalQueueItem | DepartureQueueItem | RouteStatusQueueItem;
export type QueueStopSyncStatus = 'pending' | 'sending' | 'error';

const DB_NAME = 'routes-app';
const DB_VERSION = 2;
const STORE_NAME = 'visit-queue';
const MAX_RETRIES = 5;
const ROUTE_EXECUTIONS_BASE = `${environment.baseUrl}/route-executions`;

/**
 * Cola offline-first para visitas.
 *
 * Persiste en IndexedDB → sobrevive recargas y modo avión.
 * `localId` en el servidor garantiza idempotencia en reintentos.
 *
 * Uso:
 *   visitQueueService.enqueueArrival(dto)        → encola llegada
 *   visitQueueService.enqueueDeparture(id, dto)  → encola salida
 */
@Injectable({ providedIn: 'root' })
export class VisitQueueService {
  private readonly visitService = inject(VisitService);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  readonly pendingCount = signal(0);
  readonly isSyncing = signal(false);
  readonly failedCount = signal(0);
  readonly stopSyncStatuses = signal<ReadonlyMap<string, QueueStopSyncStatus>>(new Map());


  private db: IDBDatabase | null = null;
  private dbReady: Promise<void>;
  private isFlushing = false;

  constructor() {
    this.dbReady = this.openDb();
    this.dbReady.then(() => this.refreshCounts()).then(() => this.flush());
    const onlineHandler = () => this.flush();
    const workerMessageHandler = (event: MessageEvent) => {
      if (event.data?.type === 'visit-queue-flushed') void this.refreshCounts();
    };
    window.addEventListener('online', onlineHandler);
    navigator.serviceWorker?.addEventListener('message', workerMessageHandler);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('online', onlineHandler);
      navigator.serviceWorker?.removeEventListener('message', workerMessageHandler);
    });
  }

  // ── API pública ────────────────────────────────────────────────────────────

  /** Encola y envía una visita de llegada */
  async enqueueArrival(dto: CreateVisitDto): Promise<void> {
    const item: ArrivalQueueItem = {
      queueId: crypto.randomUUID(),
      type: 'arrival',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      payload: dto,
    };
    await this.dbReady;
    await this.save(item);
    await this.refreshCounts();
    void this.registerBackgroundSync();
    void this.flush();
  }

  /** Encola y envía un registro de salida */
  async enqueueDeparture(visitLocalId: string, dto: RegisterDepartureDto): Promise<void> {
    const item: DepartureQueueItem = {
      queueId: crypto.randomUUID(),
      type: 'departure',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      visitLocalId,
      payload: dto,
    };
    await this.dbReady;
    await this.save(item);
    await this.refreshCounts();
    void this.registerBackgroundSync();
    void this.flush();
  }

  /** Encola cambio de status de ejecución de ruta */
  async enqueueRouteStatus(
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
    await this.dbReady;
    await this.save(item);
    await this.refreshCounts();
    void this.registerBackgroundSync();
    void this.flush();
  }

  // ── Flush ──────────────────────────────────────────────────────────────────

  /** Intenta enviar todos los ítems pendientes. Backoff exponencial por ítem. */
  async flush(): Promise<void> {
    if (this.isFlushing || !navigator.onLine) return;
    this.isFlushing = true;

    try {
      await this.dbReady;
      const pending = await this.getPending();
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
    await this.dbReady;
    const items = await this.getAllItems();
    await Promise.all(
      items
        .filter((item) => item.status === 'error')
        .map((item) => this.updateStatus(item.queueId, 'pending', 0)),
    );
    await this.refreshCounts();
    await this.flush();
  }

  // ── Privado ────────────────────────────────────────────────────────────────

  private async sendItem(item: QueueItem): Promise<void> {
    await this.updateStatus(item.queueId, 'sending');

    try {
      if (item.type === 'arrival') {
        await this.visitService.createVisit(item.payload).toPromise();
      } else if (item.type === 'departure') {
        await this.visitService.registerDeparture(item.visitLocalId, item.payload).toPromise();
      } else {
        await this.http
          .patch(`${ROUTE_EXECUTIONS_BASE}/${item.routeExecutionId}/status`, item.payload)
          .toPromise();
      }
      await this.updateStatus(item.queueId, 'done');
    } catch (error) {
      const nextRetry = item.retryCount + 1;

      const isClientError =
        error instanceof HttpErrorResponse &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408 &&
        error.status !== 429;

      if (isClientError) {
        await this.updateStatus(item.queueId, 'error', nextRetry);
        return;
      }

      if (nextRetry >= MAX_RETRIES) {
        await this.updateStatus(item.queueId, 'error', nextRetry);
      } else {
        await this.updateStatus(item.queueId, 'pending', nextRetry);
        const base = Math.min(1000 * 2 ** nextRetry, 30_000);
        const jitter = (Math.random() - 0.5) * 0.4 * base;
        setTimeout(() => this.flush(), base + jitter);
      }
    }
  }

  // ── Background Sync ───────────────────────────────────────────────────────

  private async registerBackgroundSync(): Promise<void> {
    if (!('serviceWorker' in navigator) || !('SyncManager' in window)) return;

    try {
      const registration = await navigator.serviceWorker.ready;
      await registration.sync.register('flush-visit-queue');
    } catch {
      // Background Sync es una optimización. La cola ya está persistida y se
      // vaciará cuando vuelva la conexión mediante el listener `online`.
    }
  }

  // ── IndexedDB helpers ──────────────────────────────────────────────────────

  private openDb(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'queueId' });
          store.createIndex('status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains('auth-store')) {
          db.createObjectStore('auth-store', { keyPath: 'key' });
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  }

  private save(item: QueueItem): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  getPending(): Promise<QueueItem[]> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('status');
    const req = index.getAll('pending');
    req.onsuccess = () => {
      const items = req.result as QueueItem[];
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // ← FIFO
      resolve(items);
    };
    req.onerror = () => reject(req.error);
    });
  }

  private async refreshCounts(): Promise<void> {
    if (!this.db) return;

    const items = await this.getAllItems();

    this.pendingCount.set(items.filter((item) => item.status !== 'done').length);
    this.failedCount.set(items.filter((item) => item.status === 'error').length);

    const arrivalStopByLocalId = new Map(
      items
        .filter((item): item is ArrivalQueueItem => item.type === 'arrival')
        .map((item) => [item.payload.localId, item.payload.executionStopId]),
    );
    const statuses = new Map<string, QueueStopSyncStatus>();
    for (const item of items) {
      if (item.status === 'done' || item.type === 'route-status') continue;
      const stopId =
        item.type === 'arrival'
          ? item.payload.executionStopId
          : arrivalStopByLocalId.get(item.visitLocalId);
      if (!stopId) continue;

      const current = statuses.get(stopId);
      const next = item.status === 'error' ? 'error' : item.status;
      if (!current || next === 'error' || (next === 'sending' && current === 'pending')) {
        statuses.set(stopId, next);
      }
    }
    this.stopSyncStatuses.set(statuses);
  }

  private getAllItems(): Promise<QueueItem[]> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result as QueueItem[]);
      req.onerror = () => reject(req.error);
    });
  }

  private updateStatus(
    queueId: string,
    status: ItemStatus,
    retryCount?: number,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(queueId);

      getReq.onsuccess = () => {
        const item = getReq.result as QueueItem | undefined;
        if (!item) {
          resolve();
          return;
        }
        item.status = status;
        if (retryCount !== undefined) item.retryCount = retryCount;
        const putReq = store.put(item);
        putReq.onsuccess = () => {
          void this.refreshCounts().finally(() => resolve());
        };
        putReq.onerror = () => reject(putReq.error);
      };

      getReq.onerror = () => reject(getReq.error);
    });
  }
}

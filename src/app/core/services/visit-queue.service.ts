import { inject, Injectable } from '@angular/core';
import { CreateVisitDto, RegisterDepartureDto } from '../../features/routes/models/visit/visit.model';
import { VisitService } from '../../features/routes/services/visit.service';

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

type QueueItem = ArrivalQueueItem | DepartureQueueItem;

const DB_NAME = 'routes-app';
const DB_VERSION = 1;
const STORE_NAME = 'visit-queue';
const MAX_RETRIES = 5;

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

  private db: IDBDatabase | null = null;
  private dbReady: Promise<void>;
  private isFlushing = false;

  constructor() {
    this.dbReady = this.openDb();
    this.dbReady.then(() => this.flush());
    window.addEventListener('online', () => this.flush());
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
    this.flush();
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
    this.flush();
  }

  // ── Flush ──────────────────────────────────────────────────────────────────

  /** Intenta enviar todos los ítems pendientes. Backoff exponencial por ítem. */
  async flush(): Promise<void> {
    if (this.isFlushing || !navigator.onLine) return;
    this.isFlushing = true;

    try {
      await this.dbReady;
      const pending = await this.getPending();

      for (const item of pending) {
        await this.sendItem(item);
      }
    } finally {
      this.isFlushing = false;
    }
  }

  // ── Privado ────────────────────────────────────────────────────────────────

  private async sendItem(item: QueueItem): Promise<void> {
    await this.updateStatus(item.queueId, 'sending');

    try {
      if (item.type === 'arrival') {
        await this.visitService.createVisit(item.payload).toPromise();
      } else {
        await this.visitService.registerDeparture(item.visitLocalId, item.payload).toPromise();
      }
      await this.updateStatus(item.queueId, 'done');
    } catch {
      const nextRetry = item.retryCount + 1;
      if (nextRetry >= MAX_RETRIES) {
        await this.updateStatus(item.queueId, 'error', nextRetry);
      } else {
        await this.updateStatus(item.queueId, 'pending', nextRetry);
        // Backoff exponencial: 2s, 4s, 8s, 16s, ...
        const delay = Math.min(1000 * 2 ** nextRetry, 30_000);
        setTimeout(() => this.flush(), delay);
      }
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

  private getPending(): Promise<QueueItem[]> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('status');
      const req = index.getAll('pending');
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
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      };

      getReq.onerror = () => reject(getReq.error);
    });
  }
}

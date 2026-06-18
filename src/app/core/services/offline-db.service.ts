import { Injectable } from '@angular/core';

const DB_NAME = 'routes-offline-db';
const DB_VERSION = 1;

const STORES = {
  ROUTE_EXECUTIONS: 'route_executions',
  STOPS: 'stops',
  VISITS_LOG: 'visits_log',
} as const;

export type OfflineStoreName = (typeof STORES)[keyof typeof STORES];

@Injectable({ providedIn: 'root' })
export class OfflineDbService {
  private db: IDBDatabase | null = null;
  private dbReady: Promise<void>;

  constructor() {
    this.dbReady = this.openDb();
  }

  async put<T>(store: string, item: T): Promise<T> {
    await this.dbReady;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const req = tx.objectStore(store).put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  }

  async get<T>(store: string, key: string): Promise<T | undefined> {
    await this.dbReady;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  async getAll<T>(store: string): Promise<T[]> {
    await this.dbReady;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  async getAllByIndex<T>(store: string, indexName: string, value: string): Promise<T[]> {
    await this.dbReady;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const index = tx.objectStore(store).index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  async delete(store: string, key: string): Promise<void> {
    await this.dbReady;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const req = tx.objectStore(store).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async clear(store: string): Promise<void> {
    await this.dbReady;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const req = tx.objectStore(store).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  private openDb(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains(STORES.ROUTE_EXECUTIONS)) {
          const execStore = db.createObjectStore(STORES.ROUTE_EXECUTIONS, { keyPath: 'id' });
          execStore.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.STOPS)) {
          const stopStore = db.createObjectStore(STORES.STOPS, { keyPath: 'id' });
          stopStore.createIndex('executionId', 'executionId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.VISITS_LOG)) {
          const visitStore = db.createObjectStore(STORES.VISITS_LOG, { keyPath: 'localId' });
          visitStore.createIndex('stopId', 'stopId', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  }
}

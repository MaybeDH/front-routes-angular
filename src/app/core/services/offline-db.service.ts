import { Injectable } from '@angular/core';
import { IndexedDbGateway } from '../offline/indexed-db-gateway';
import {
  ROUTES_OFFLINE_DB_NAME,
  ROUTES_OFFLINE_DB_VERSION,
  ROUTES_OFFLINE_STORES,
} from '../offline/routes-offline-db.schema';

export type { OfflineStoreName } from '../offline/routes-offline-db.schema';

/** Facade over IndexedDbGateway for the routes-offline-db database (route/session cache). */
@Injectable({ providedIn: 'root' })
export class OfflineDbService {
  private readonly gateway = new IndexedDbGateway(
    ROUTES_OFFLINE_DB_NAME,
    ROUTES_OFFLINE_DB_VERSION,
    (db) => {
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.ROUTE_EXECUTIONS)) {
        const execStore = db.createObjectStore(ROUTES_OFFLINE_STORES.ROUTE_EXECUTIONS, {
          keyPath: 'id',
        });
        execStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.STOPS)) {
        const stopStore = db.createObjectStore(ROUTES_OFFLINE_STORES.STOPS, { keyPath: 'id' });
        stopStore.createIndex('executionId', 'executionId', { unique: false });
      }
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.VISITS_LOG)) {
        const visitStore = db.createObjectStore(ROUTES_OFFLINE_STORES.VISITS_LOG, {
          keyPath: 'localId',
        });
        visitStore.createIndex('stopId', 'stopId', { unique: false });
      }
      // One record per tenant: keying by tenantId bounds growth and makes a
      // cross-tenant read impossible by construction.
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.ROUTE_TODAY)) {
        db.createObjectStore(ROUTES_OFFLINE_STORES.ROUTE_TODAY, { keyPath: 'tenantId' });
      }
    },
  );

  put<T>(store: string, item: T): Promise<T> {
    return this.gateway.put(store, item);
  }

  get<T>(store: string, key: string): Promise<T | undefined> {
    return this.gateway.get(store, key);
  }

  getAll<T>(store: string): Promise<T[]> {
    return this.gateway.getAll(store);
  }

  getAllByIndex<T>(store: string, indexName: string, value: string): Promise<T[]> {
    return this.gateway.getAllByIndex(store, indexName, value);
  }

  delete(store: string, key: string): Promise<void> {
    return this.gateway.delete(store, key);
  }

  clear(store: string): Promise<void> {
    return this.gateway.clear(store);
  }
}

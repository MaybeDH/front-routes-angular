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
      // Un registro por waypoint consultado. Se llena por demanda (lo que el
      // usuario abre), no por prefetch: el tamano lo acota el uso real.
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.WAYPOINTS)) {
        db.createObjectStore(ROUTES_OFFLINE_STORES.WAYPOINTS, { keyPath: 'id' });
      }
      // Solo la primera pagina, un registro por tenant. Las siguientes paginas
      // son paginacion en vivo y no tienen sentido offline.
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.NOTIFICATIONS)) {
        db.createObjectStore(ROUTES_OFFLINE_STORES.NOTIFICATIONS, { keyPath: 'tenantId' });
      }
      // Cache generico de respuestas GET (cacheInterceptor). El indice por
      // cachedAt existe para poder desalojar lo mas viejo sin recorrer todo.
      if (!db.objectStoreNames.contains(ROUTES_OFFLINE_STORES.API_CACHE)) {
        const apiStore = db.createObjectStore(ROUTES_OFFLINE_STORES.API_CACHE, { keyPath: 'key' });
        apiStore.createIndex('cachedAt', 'cachedAt', { unique: false });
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

  /** Lectura y escritura en UNA transaccion. Ver IndexedDbGateway.mutate. */
  mutate<T, R>(
    store: string,
    key: string,
    apply: (current: T | undefined) => { next: T; result: R } | undefined,
  ): Promise<R | undefined> {
    return this.gateway.mutate(store, key, apply);
  }

  delete(store: string, key: string): Promise<void> {
    return this.gateway.delete(store, key);
  }

  clear(store: string): Promise<void> {
    return this.gateway.clear(store);
  }
}

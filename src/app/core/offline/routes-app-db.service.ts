import { Injectable } from '@angular/core';
import { IndexedDbGateway } from './indexed-db-gateway';
import {
  ROUTES_APP_DB_NAME,
  ROUTES_APP_DB_VERSION,
  ROUTES_APP_STORES,
  VISIT_QUEUE_STATUS_INDEX,
} from './routes-app-db.schema';

/**
 * Single IndexedDB connection to the `routes-app` database, shared by the
 * visit-queue and auth-token-mirror repositories. Consolidates what used to
 * be up to 5 independent `indexedDB.open` calls into one root singleton, so
 * a future schema-version bump only needs one `onupgradeneeded` to reason about.
 */
@Injectable({ providedIn: 'root' })
export class RoutesAppDbService {
  readonly gateway = new IndexedDbGateway(ROUTES_APP_DB_NAME, ROUTES_APP_DB_VERSION, (db) => {
    if (!db.objectStoreNames.contains(ROUTES_APP_STORES.VISIT_QUEUE)) {
      const store = db.createObjectStore(ROUTES_APP_STORES.VISIT_QUEUE, { keyPath: 'queueId' });
      store.createIndex(VISIT_QUEUE_STATUS_INDEX, VISIT_QUEUE_STATUS_INDEX, { unique: false });
    }
    if (!db.objectStoreNames.contains(ROUTES_APP_STORES.AUTH_STORE)) {
      db.createObjectStore(ROUTES_APP_STORES.AUTH_STORE, { keyPath: 'key' });
    }
  });
}

import { Injectable, inject } from '@angular/core';
import { RoutesAppDbService } from './routes-app-db.service';
import { AUTH_STORE_KEYS, ROUTES_APP_STORES } from './routes-app-db.schema';

interface AuthStoreRecord {
  key: string;
  value: string;
}

/**
 * Mirrors the access token / active tenant id into the `auth-store` IndexedDB
 * store so the service worker can read them while the app is offline.
 * AuthStore depends on this instead of opening IndexedDB itself.
 */
@Injectable({ providedIn: 'root' })
export class AuthOfflineRepository {
  private readonly db = inject(RoutesAppDbService);

  saveToken(token: string): Promise<AuthStoreRecord> {
    return this.put(AUTH_STORE_KEYS.ACCESS_TOKEN, token);
  }

  clearToken(): Promise<void> {
    return this.db.gateway.delete(ROUTES_APP_STORES.AUTH_STORE, AUTH_STORE_KEYS.ACCESS_TOKEN);
  }

  saveActiveTenant(tenantId: string): Promise<AuthStoreRecord> {
    return this.put(AUTH_STORE_KEYS.ACTIVE_TENANT_ID, tenantId);
  }

  clearActiveTenant(): Promise<void> {
    return this.db.gateway.delete(ROUTES_APP_STORES.AUTH_STORE, AUTH_STORE_KEYS.ACTIVE_TENANT_ID);
  }

  private put(key: string, value: string): Promise<AuthStoreRecord> {
    return this.db.gateway.put(ROUTES_APP_STORES.AUTH_STORE, { key, value });
  }
}

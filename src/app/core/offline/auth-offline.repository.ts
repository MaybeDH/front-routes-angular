import { Injectable, inject } from '@angular/core';
import { RoutesAppDbService } from './routes-app-db.service';
import { ACTIVE_IDENTITY_KEY, ROUTES_APP_STORES } from './routes-app-db.schema';

/**
 * The identity the service worker must use when it flushes the queue on its
 * own. `apiBaseUrl` travels with it because the worker is copied verbatim by
 * the build and cannot import `environment` — without this it would have to
 * hardcode one host and would flush a staging device's queue into production.
 */
export interface ActiveIdentityRecord {
  key: string;
  userId: string;
  tenantId: string | null;
  accessToken: string;
  apiBaseUrl: string;
}

export type ActiveIdentity = Omit<ActiveIdentityRecord, 'key'>;

/**
 * Mirrors the active identity into the `auth-store` IndexedDB store so the
 * service worker can read it while the app is offline. AuthStore depends on
 * this instead of opening IndexedDB itself.
 *
 * ── Why ONE record and not one per field ──
 *
 * The token and the tenant used to be two independent records written by two
 * independent code paths. Switching accounts rewrote the tenant but not the
 * token, so the worker read account B's tenant with account A's token and sent
 * queued work under a spliced identity. A single record makes that
 * unrepresentable: one `put` is one transaction, so the worker either sees the
 * whole previous identity or the whole new one, never a mix of the two.
 */
@Injectable({ providedIn: 'root' })
export class AuthOfflineRepository {
  private readonly db = inject(RoutesAppDbService);

  save(identity: ActiveIdentity): Promise<ActiveIdentityRecord> {
    return this.db.gateway.put(ROUTES_APP_STORES.AUTH_STORE, {
      key: ACTIVE_IDENTITY_KEY,
      ...identity,
    });
  }

  async read(): Promise<ActiveIdentity | null> {
    const record = await this.db.gateway.get<ActiveIdentityRecord>(
      ROUTES_APP_STORES.AUTH_STORE,
      ACTIVE_IDENTITY_KEY,
    );
    if (!record) return null;
    const { key: _key, ...identity } = record;
    return identity;
  }

  clear(): Promise<void> {
    return this.db.gateway.delete(ROUTES_APP_STORES.AUTH_STORE, ACTIVE_IDENTITY_KEY);
  }
}

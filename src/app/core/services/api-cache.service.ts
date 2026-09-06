import { inject, Injectable } from '@angular/core';
import { OfflineDbService } from './offline-db.service';
import { ROUTES_OFFLINE_STORES } from '../offline/routes-offline-db.schema';

export interface CachedApiResponse {
  key: string;
  tenantId: string;
  url: string;
  cachedAt: string;
  body: unknown;
}

/** Tope de respuestas guardadas antes de empezar a desalojar las mas viejas. */
const MAX_ENTRIES = 300;
/** Cada cuantas escrituras se revisa el tope. Recorrer el store en cada
 *  guardado seria caro y no aporta: el crecimiento es gradual. */
const EVICTION_INTERVAL = 25;

/**
 * Almacen del cache generico de GET. Es un repositorio: sin HTTP, sin señales,
 * sin decidir cuando usarlo — eso es del interceptor.
 */
@Injectable({ providedIn: 'root' })
export class ApiCacheService {
  private readonly db = inject(OfflineDbService);
  private writesSinceEviction = 0;

  async save(entry: Omit<CachedApiResponse, 'cachedAt'>): Promise<void> {
    const record: CachedApiResponse = { ...entry, cachedAt: new Date().toISOString() };
    await this.db.put(ROUTES_OFFLINE_STORES.API_CACHE, record);

    if (++this.writesSinceEviction >= EVICTION_INTERVAL) {
      this.writesSinceEviction = 0;
      await this.evictOldest();
    }
  }

  get(key: string): Promise<CachedApiResponse | undefined> {
    return this.db.get<CachedApiResponse>(ROUTES_OFFLINE_STORES.API_CACHE, key);
  }

  /** Deja el store en MAX_ENTRIES borrando las entradas mas antiguas. */
  private async evictOldest(): Promise<void> {
    const all = await this.db.getAll<CachedApiResponse>(ROUTES_OFFLINE_STORES.API_CACHE);
    if (all.length <= MAX_ENTRIES) return;

    const excess = [...all]
      .sort((a, b) => a.cachedAt.localeCompare(b.cachedAt))
      .slice(0, all.length - MAX_ENTRIES);

    for (const entry of excess) {
      await this.db.delete(ROUTES_OFFLINE_STORES.API_CACHE, entry.key);
    }
  }
}

import { inject, Injectable } from '@angular/core';
import { OfflineDbService } from './offline-db.service';
import { ROUTES_OFFLINE_STORES } from '../offline/routes-offline-db.schema';
import { RouteExecutionToday } from '../../features/routes/models/route-execution/dtos/response/route-execution-today';

/** `null` route = "no route assigned for that day", which is a cacheable answer too. */
interface CachedRouteToday {
  tenantId: string;
  /** Local YYYY-MM-DD at write time. A record from another day is not today's answer. */
  dateKey: string;
  cachedAt: string;
  route: RouteExecutionToday | null;
}

/**
 * Cache-fallback storage for the collaborator dashboard's "route of today".
 *
 * Kept separate from RouteCacheService: that one snapshots an ExecuteSession
 * (flat stops, visit state) for the execution screen, while this one stores the
 * RouteExecutionToday read model (progress + nested waypoint). Different shapes,
 * different lifecycles — they only share the OfflineDbService facade.
 */
@Injectable({ providedIn: 'root' })
export class RouteTodayCacheService {
  private readonly db = inject(OfflineDbService);

  async save(tenantId: string, dateKey: string, route: RouteExecutionToday | null): Promise<void> {
    const record: CachedRouteToday = {
      tenantId,
      dateKey,
      cachedAt: new Date().toISOString(),
      route,
    };
    await this.db.put(ROUTES_OFFLINE_STORES.ROUTE_TODAY, record);
  }

  /**
   * `undefined` = nothing usable cached (no record, or the record belongs to
   * another day). `null` = cached answer is "no route today". Callers must keep
   * those apart: the first has to surface the network error, the second is data.
   */
  async get(tenantId: string, dateKey: string): Promise<RouteExecutionToday | null | undefined> {
    const record = await this.db.get<CachedRouteToday>(
      ROUTES_OFFLINE_STORES.ROUTE_TODAY,
      tenantId,
    );
    if (!record || record.dateKey !== dateKey) return undefined;
    return record.route;
  }

  clear(tenantId: string): Promise<void> {
    return this.db.delete(ROUTES_OFFLINE_STORES.ROUTE_TODAY, tenantId);
  }
}

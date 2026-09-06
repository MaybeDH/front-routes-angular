import { inject, Injectable } from '@angular/core';
import { OfflineDbService } from './offline-db.service';
import { ROUTES_OFFLINE_STORES } from '../offline/routes-offline-db.schema';
import { Waypoint } from '../../models/waypoint/waypoint.model';

interface CachedWaypoint {
  id: string;
  tenantId: string;
  cachedAt: string;
  waypoint: Waypoint;
}

/**
 * Cache de consulta de waypoints, alimentado por demanda: se guarda lo que el
 * usuario abre, sin prefetch.
 *
 * A diferencia del cache de la ruta de hoy, aca no hay caducidad por fecha: la
 * direccion o el telefono de un cliente de la semana pasada siguen sirviendo, y
 * el cartel de datos locales ya avisa que pueden no estar al dia.
 */
@Injectable({ providedIn: 'root' })
export class WaypointCacheService {
  private readonly db = inject(OfflineDbService);

  async save(tenantId: string, waypoint: Waypoint): Promise<void> {
    const record: CachedWaypoint = {
      id: waypoint.id,
      tenantId,
      cachedAt: new Date().toISOString(),
      waypoint,
    };
    await this.db.put(ROUTES_OFFLINE_STORES.WAYPOINTS, record);
  }

  /**
   * `undefined` = nada utilizable, incluido el registro de OTRO tenant. Los ids
   * son UUID y no colisionan, pero sin este chequeo un cambio de tenant podria
   * leer offline un cliente al que ya no se tiene acceso.
   */
  async get(tenantId: string, id: string): Promise<Waypoint | undefined> {
    const record = await this.db.get<CachedWaypoint>(ROUTES_OFFLINE_STORES.WAYPOINTS, id);
    if (!record || record.tenantId !== tenantId) return undefined;
    return record.waypoint;
  }
}

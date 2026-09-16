import { Observable } from 'rxjs';
import { ExecuteSessionStop } from '../../../../../models/route-execution/dtos/response/execute-session';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/**
 * Calcula un nuevo orden para las paradas pendientes de una ejecución.
 * Cada implementación resuelve el orden por su propio medio (ruteo real vía
 * OSRM, cercanía en línea recta, etc.) y devuelve los waypointIds ya en el
 * orden sugerido. Es puramente de cálculo — no persiste nada; el llamador
 * decide qué hacer con el resultado (acá, solo reordenar la vista).
 */
export interface WaypointOrderingStrategy {
  readonly id: 'proximity' | 'route';

  /** Señal barata de si la estrategia puede intentarse ahora mismo (p.ej. sin red). */
  isAvailable(): boolean;

  reorder(pendingStops: ExecuteSessionStop[], currentPosition: GeoPoint): Observable<string[]>;
}

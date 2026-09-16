import { Injectable } from '@angular/core';
import { defer, from, Observable } from 'rxjs';
import { environment } from '../../../../../../../../environments/environment';
import { ExecuteSessionStop } from '../../../../../models/route-execution/dtos/response/execute-session';
import { GeoPoint, WaypointOrderingStrategy } from './waypoint-ordering.strategy';

interface OsrmTripWaypoint {
  waypoint_index: number;
  input_index?: number;
}

interface OsrmTripResponse {
  code: string;
  trips?: { distance: number; duration: number }[];
  waypoints?: OsrmTripWaypoint[];
  message?: string;
}

/**
 * Ordena usando el trazado real de calles (OSRM), pegándole directo al
 * servidor público — a propósito NO pasa por HttpClient: los interceptores
 * de auth/tenant de esta app agregan el Bearer token y X-Tenant-Id a TODA
 * petición que no sea /auth/*, y eso no puede viajar a un servidor de
 * terceros. `fetch` crudo evita ese pipeline por completo.
 *
 * Necesita conexión: `isAvailable()` es una señal barata (navigator.onLine),
 * no una garantía — la llamada real puede igual fallar sin red intermitente.
 */
@Injectable({ providedIn: 'root' })
export class RouteOrderingStrategy implements WaypointOrderingStrategy {
  readonly id = 'route' as const;

  isAvailable(): boolean {
    return navigator.onLine;
  }

  reorder(pendingStops: ExecuteSessionStop[], currentPosition: GeoPoint): Observable<string[]> {
    return defer(() => from(this.fetchOptimizedOrder(pendingStops, currentPosition)));
  }

  private async fetchOptimizedOrder(
    pendingStops: ExecuteSessionStop[],
    origin: GeoPoint,
  ): Promise<string[]> {
    // Índice 0 = posición GPS actual (origen sintético); 1..N = paradas pendientes.
    const coordinates: [number, number][] = [
      [origin.longitude, origin.latitude],
      ...pendingStops.map((s) => [s.longitude, s.latitude] as [number, number]),
    ];
    const coordString = coordinates.map(([lng, lat]) => `${lng},${lat}`).join(';');
    const url =
      `${environment.osrmBaseUrl}/trip/v1/driving/${coordString}` +
      '?overview=false&source=first&roundtrip=false&destination=last';

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`OSRM respondió con estado ${response.status}`);
    }

    const data: OsrmTripResponse = await response.json();
    if (data.code !== 'Ok' || !data.trips?.length || !data.waypoints) {
      throw new Error(`OSRM no pudo calcular un orden: ${data.code} ${data.message ?? ''}`.trim());
    }

    // waypoints está en orden de entrada; ordenar por waypoint_index da el
    // orden de recorrido, y cada input_index apunta a la coordenada original.
    const orderedInputIndices = [...data.waypoints]
      .sort((a, b) => a.waypoint_index - b.waypoint_index)
      .map((wp, i) => wp.input_index ?? i);

    // Descarta el índice 0 (el origen GPS sintético no es una parada real).
    return orderedInputIndices
      .filter((inputIndex) => inputIndex > 0)
      .map((inputIndex) => pendingStops[inputIndex - 1].waypointId);
  }
}

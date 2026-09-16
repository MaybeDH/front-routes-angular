import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { haversineDistance } from '../../../../../../../core/services/geolocation.service';
import { ExecuteSessionStop } from '../../../../../models/route-execution/dtos/response/execute-session';
import { GeoPoint, WaypointOrderingStrategy } from './waypoint-ordering.strategy';

/**
 * Ordena por cercanía en línea recta (Haversine), sin depender de red ni de OSRM.
 * No conoce calles, sentidos ni barreras físicas — es el plan B cuando no hay
 * conexión para pedirle a OSRM el orden real de ruteo.
 */
@Injectable({ providedIn: 'root' })
export class ProximityOrderingStrategy implements WaypointOrderingStrategy {
  readonly id = 'proximity' as const;

  isAvailable(): boolean {
    return true;
  }

  reorder(pendingStops: ExecuteSessionStop[], currentPosition: GeoPoint): Observable<string[]> {
    return of(this.nearestNeighborOrder(pendingStops, currentPosition));
  }

  /** Greedy nearest-neighbor: desde la posición actual, siempre salta a la parada pendiente más cercana. */
  private nearestNeighborOrder(stops: ExecuteSessionStop[], from: GeoPoint): string[] {
    const remaining = [...stops];
    const ordered: string[] = [];
    let origin = from;

    while (remaining.length > 0) {
      let closestIndex = 0;
      let closestDistance = Infinity;

      remaining.forEach((stop, index) => {
        const distance = haversineDistance(
          origin.latitude,
          origin.longitude,
          stop.latitude,
          stop.longitude,
        );
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });

      const [closest] = remaining.splice(closestIndex, 1);
      ordered.push(closest.waypointId);
      origin = { latitude: closest.latitude, longitude: closest.longitude };
    }

    return ordered;
  }
}

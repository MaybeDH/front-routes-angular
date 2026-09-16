export interface OptimizeRouteMetrics {
  distanceKm: number;   // km de red vial (OSRM)
  drivingMin: number;   // min solo conducción (OSRM) — NO incluye visitas
  geometry: string;     // polyline
}

export interface OptimizeOrderStop {
  stopId: string;
  waypointId: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  newOrder: number;
  currentOrder: number;
  moved: boolean;       // ← ahora viene del back
}

export interface OptimizeOrderResponse {
  templateId: string;
  stops: OptimizeOrderStop[];
  hasChanges: boolean;
  proposed: OptimizeRouteMetrics;
  previous: OptimizeRouteMetrics;
}
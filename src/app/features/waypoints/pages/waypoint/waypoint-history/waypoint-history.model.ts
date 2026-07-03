export type VisitStatus = 'completed' | 'skipped' | 'pending' | 'in_progress';

export interface GeoPoint {
  type: 'Point';
  /** GeoJSON: [lng, lat] */
  coordinates: [number, number];
}

export interface HistoryVisit {
  id: string;
  localId: string;
  collaboratorId: string;
  status: VisitStatus;
  arrivalTimestamp: string;
  departureTimestamp: string | null;
  distanceToClientMeters: string;
  isGpsValid: boolean;
  storedGpsValid: boolean;
  visitProofCount: number;
  /** Punto GPS registrado del colaborador. Requiere que el backend lo incluya. */
  location?: GeoPoint;
}

export interface HistoryWaypoint {
  id: string;
  name: string;
  address: string;
  /** Ubicación del punto de venta. Requiere que el backend lo incluya. */
  location?: GeoPoint;
  radiusMeters?: number;
}

export interface WaypointHistoryResponse {
  waypoint: HistoryWaypoint;
  visits: HistoryVisit[];
  totalVisits: number;
  completedVisits: number;
}

/** Fila lista para pintar (todo formateado en el componente). */
export interface VisitRow {
  id: string;
  status: VisitStatus;
  statusLabel: string;
  dateLabel: string;
  timeLabel: string;
  duration: string | null;
  distanceLabel: string;
  inside: boolean;
  gpsValid: boolean;
  proofs: number;
}
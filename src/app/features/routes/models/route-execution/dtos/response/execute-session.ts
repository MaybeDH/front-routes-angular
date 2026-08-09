import { VisitStatus } from '../../../visit/visit.model';

export interface ExecuteSessionVisit {
  localId: string;
  status: VisitStatus;
  arrivalTimestamp: string;
  /** null = llegada registrada, salida pendiente */
  departureTimestamp: string | null;
}

export interface ExecuteSessionStop {
  id: string; // executionStopId
  stopOrder: number;
  waypointId: string;
  name: string;
  address: string;
  zone: string;
  /** Latitud extraída del GeoJSON por el backend */
  latitude: number;
  /** Longitud extraída del GeoJSON por el backend */
  longitude: number;
  deliveryWindowStart: string | null;
  deliveryWindowEnd: string | null;
  /** null = parada no visitada aún */
  visit: ExecuteSessionVisit | null;
}

export interface ExecuteSession {
  id: string;
  status: string;
  geometry?: string;
  templateName: string | null;
  startTime: string | null;
  totalStops: number;
  stops: ExecuteSessionStop[];
}

export interface CreateVisitDto {
  /** UUID v4 generado en el dispositivo — garantiza idempotencia en reintentos */
  localId: string;
  executionId: string;
  executionStopId: string;
  waypointId: string;
  arrivalTimestamp: string; // ISO 8601
  arrivalLocation?: { latitude: number; longitude: number };
  visitStatus: 'completed' | 'failed_out_of_radius' | 'skipped';
  notes?: string;
}

export interface RegisterDepartureDto {
  departureTimestamp: string; // ISO 8601
  departureLocation?: { latitude: number; longitude: number };
  notes?: string;
}

export interface Visit {
  id: string;
  localId: string;
  executionId: string;
  executionStopId: string;
  waypointId: string;
  arrivalTimestamp: string;
  departureTimestamp?: string | null;
  arrivalLocation?: { latitude: number; longitude: number } | null;
  departureLocation?: { latitude: number; longitude: number } | null;
  distanceToClientMeters?: number | null;
  isWithinRadius?: boolean | null;
  validationRadiusMeters?: number | null;
  visitStatus: string;
  notes?: string | null;
}

/** Espeja el enum VisitStatus del backend */
export type VisitStatus = 'completed' | 'failed_closed' | 'failed_other' | 'skipped';

export interface CreateVisitDto {
  /** UUID v4 generado en el dispositivo — garantiza idempotencia en reintentos */
  localId: string;
  /** Campo 'status' en el backend (no 'visitStatus') */
  status: VisitStatus;
  arrivalTimestamp: string; // ISO 8601
  /** Requerido por el backend (@IsNotEmpty) */
  arrivalLocation: { latitude: number; longitude: number };
  waypointId: string;
  /** Obligatorio cuando status = 'failed_other' */
  failureReason?: string;
  executionId?: string;
  executionStopId?: string;
  notes?: string;
  createdOffline?: boolean;
}

export interface RegisterDepartureDto {
  departureTimestamp: string; // ISO 8601
  departureLocation?: { latitude: number; longitude: number };
  notes?: string;
}

export interface Visit {
  id: string;
  localId: string;
  executionId?: string | null;
  executionStopId?: string | null;
  waypointId: string;
  arrivalTimestamp: string;
  departureTimestamp?: string | null;
  arrivalLocation?: { latitude: number; longitude: number } | null;
  departureLocation?: { latitude: number; longitude: number } | null;
  distanceToClientMeters?: number | null;
  isWithinRadius?: boolean | null;
  validationRadiusMeters?: number | null;
  status: VisitStatus;
  notes?: string | null;
}

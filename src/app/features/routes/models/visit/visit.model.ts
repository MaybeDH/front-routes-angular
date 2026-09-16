/** Espeja el enum VisitStatus del backend */
export type VisitStatus = 'completed' | 'failed_closed' | 'failed_other' | 'skipped';

export type ArrivalSource = 'manual' | 'automatic';

export interface CreateVisitDto {
  localId: string;
  status: VisitStatus;
  arrivalTimestamp: string;
  arrivalLocation?: { latitude: number; longitude: number };
  waypointId: string;
  failureReason?: string;
  executionId?: string;
  executionStopId?: string;
  notes?: string;
  createdOffline?: boolean;
  source?: ArrivalSource;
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

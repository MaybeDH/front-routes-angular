// route-execution-today.interface.ts

export type RouteExecutionStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type StopStatus = 'pending' | 'completed' | 'alert' | 'skipped';

export interface RouteExecutionToday {
  id:            string;
  routeName:     string;
  status:        RouteExecutionStatus;  // era string genérico
  scheduledDate: string;                // es un date string "2026-05-08", no Date
  startTime:     string | null;
  endTime:       string | null;
  progress:      Progress;
  stops:         RouteStop[];           // renombrado para no chocar con el Stop local del dashboard
}

export interface Progress {
  completed:  number;
  total:      number;
  percentage: number;
}

export interface RouteStop {
  id:               string;
  order:            number;
  status:           StopStatus;         // era string genérico
  estimatedArrival: number | null;
  notes:            string | null;
  visit:            VisitSummary | null;
  waypoint:         Waypoint;
}

export interface VisitSummary {
  status:           string;
  failureReason:    string | null;
  isWithinRadius:   boolean | null;
  arrivalTimestamp: string;
}

export interface Waypoint {
  id:           string;
  name:         string;
  address:      string | null;
  zone:         string | null;
  contactName:  string | null;
  contactPhone: string | null;
  location:     { lat: number; lng: number } | null;
}
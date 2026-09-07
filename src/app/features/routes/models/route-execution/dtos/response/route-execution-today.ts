export type RouteExecutionStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type StopStatus = 'pending' | 'visited' | 'skipped' | 'completed' | 'alert';

export interface RouteExecutionToday {
  id: string;
  routeName: string;
  status: RouteExecutionStatus; // era string genérico
  scheduledDate: string; // es un date string "2026-05-08", no Date
  startTime: string | null;
  endTime: string | null;
  progress: Progress;
  stops: RouteStop[];
}

export interface Progress {
  completed: number;
  total: number;
  percentage: number;
}

export interface RouteStop {
  id: string;
  routeId: string;
  waypointId: string;
  order: number;
  status: StopStatus;
  estimatedArrival?: string | null;
  deliveryWindowStart?: string | null;
  deliveryWindowEnd?: string | null;
  distanceFromPrevious?: number | null;
  arrivedAt?: string | null;
  notes?: string | null;
  waypoint: {
    id: string;
    name: string;
    address: string | null;
    zone: string | null;
    visitFrequency?: string | null;
    contactName: string | null;
    contactPhone: string | null;
    location: { lat: number; lng: number } | null;
  };
}

export interface VisitSummary {
  status: string;
  failureReason: string | null;
  isWithinRadius: boolean | null;
  arrivalTimestamp: string;
}

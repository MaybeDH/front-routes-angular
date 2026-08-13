// route-execution-today.interface.ts

import { Waypoint } from "../../../../../../models/waypoint/waypoint.model";

export type RouteExecutionStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type StopStatus = 'pending' | 'visited' | 'skipped'|'completed'|'alert';

export interface RouteExecutionToday {
  id: string;
  routeName: string;
  status: RouteExecutionStatus; // era string genérico
  scheduledDate: string; // es un date string "2026-05-08", no Date
  startTime: string | null;
  endTime: string | null;
  progress: Progress;
  stops: RouteStop[]; // renombrado para no chocar con el Stop local del dashboard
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
  stopOrder: number;
  status: StopStatus;
  estimatedArrival?: string | null;
  distanceFromPrevious?: number | null;
  arrivedAt?: string | null;
  notes?: string | null;
  waypoint: Waypoint;
}

export interface VisitSummary {
  status: string;
  failureReason: string | null;
  isWithinRadius: boolean | null;
  arrivalTimestamp: string;
}


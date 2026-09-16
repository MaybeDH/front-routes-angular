import { Waypoint } from '../waypoint/waypoint.model';
import { RouteStatus } from './route-status.enum';

export interface RouteStop {
  id: string;
  routeId: string;
  waypointId: string;
  stopOrder: number;
  status: 'pending' | 'visited' | 'skipped';
  estimatedArrival?: string | null;
  distanceFromPrevious?: number | null;
  arrivedAt?: string | null;
  notes?: string | null;
  waypoint: Waypoint; // siempre presente en getById
}
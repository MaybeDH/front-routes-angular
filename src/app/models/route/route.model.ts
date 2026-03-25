import { Waypoint } from '../waypoint/waypoint.model';
import { RouteStatus } from './route-status.enum';

export interface RouteFilter {
  search?: string;
  scheduledDate?: string;
  assignedUserId?: string;
  status?: RouteStatus;
  page?: number;
  limit?: number;
}

export interface Route {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  scheduledDate: string;
  status: RouteStatus;

  assignedUserId?: string | null;
  assignedUser?: RouteAssignedUser | null; // solo en getById

  estimatedDistance?: number | null;
  estimatedDuration?: number | null;
  actualDistance?: number | null;
  actualDuration?: number | null;

  geometry?: string | null;
  startLatitude?: number | null;
  startLongitude?: number | null;

  startedAt?: string | null;
  completedAt?: string | null;
  notes?: string | null;
  cancelReason?: string | null;

  stops: RouteStop[]; // solo en getById, getAll devuelve []
  optimizeOrder?: boolean;
}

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

export interface RouteAssignedUser {
  createdAt: Date;
  updatedAt: Date;
  createdBy: null;
  updatedBy: null;
  id: string;
  email: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  platformRole: null;
}

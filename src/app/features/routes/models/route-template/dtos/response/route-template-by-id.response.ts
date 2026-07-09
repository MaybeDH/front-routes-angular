import { WeekDay } from '../../../../../../models/enums/week-day.enum';

export interface RouteTemplateByIdResponse {
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: null;
  id: string;
  tenantId: string;
  name: string;
  scheduledDays: WeekDay[];
  notes: string;
  isActive: boolean;
  stops: Stop[];
}

export interface Stop {
  createdAt: Date;
  updatedAt: Date;
  createdBy: null;
  updatedBy: null;
  id: string;
  templateId: string;
  waypointId: string;
  stopOrder: number;
  estimatedArrival: number;
  notes: null;
  deliveryWindowStart: string | null;
  deliveryWindowEnd: string | null;
  waypoint: Waypoint;
}

export interface Waypoint {
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: null;
  id: string;
  tenantId: string;
  name: string;
  contactName: string;
  contactPhone: string;
  address: string;
  zone: string;
  location: Location;
  visitFrequency: string;
  status: string;
  notes: string;
}

export interface Location {
  type: string;
  coordinates: number[];
}

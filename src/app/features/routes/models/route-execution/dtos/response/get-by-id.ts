export interface RouteExecutionGetById {
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: null;
  id: string;
  tenantId: string;
  templateId: string;
  scheduledDate: Date;
  status: string;
  createdAutomatically: boolean;
  estimatedDistanceKm: null;
  estimatedDurationMinutes: null;
  actualDistanceKm: null;
  actualDurationMinutes: null;
  startLocation: null;
  startTime: null;
  endTime: null;
  notes: string;
  template: Template;
  stops: Stop[];
  collaborators: Collaborator[];
}

export interface Collaborator {
  id: string;
  executionId: string;
  userTenantId: string;
}

export interface Stop {
  createdAt: Date;
  updatedAt: Date;
  createdBy: null;
  updatedBy: null;
  id: string;
  executionId: string;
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
  createdBy: null;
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
  notes: null | string;
}

export interface Location {
  type: string;
  coordinates: number[];
}

export interface Template {
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: null;
  id: string;
  tenantId: string;
  name: string;
  scheduledDays: string[];
  notes: string;
  isActive: boolean;
}

export interface RouteTemplateStopResponse {
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  id: string;
  templateId: string;
  waypointId: string;
  stopOrder: number;
  estimatedArrival: number;
  notes: string | null;
  deliveryWindowStart: string | null;
  deliveryWindowEnd: string | null;
  waypoint: RouteTemplateStopWaypointResponse;
}

export interface RouteTemplateStopWaypointResponse {
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  id: string;
  tenantId: string;
  name: string;
  contactName: string;
  contactPhone: string;
  address: string;
  zone: string;
  location: RouteTemplateWaypointLocation;
  visitFrequency: string;
  status: string;
  notes: string;
}

export interface RouteTemplateWaypointLocation {
  type: string;
  coordinates: number[];
}

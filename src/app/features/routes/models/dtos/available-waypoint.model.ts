export interface AvailableWaypoint {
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

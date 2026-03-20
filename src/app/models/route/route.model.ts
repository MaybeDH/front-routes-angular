export interface RouteFilter {
  search?: string;
  scheduledDate?: string;
  assignedUserId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface Route {
  createdAt: Date;
  updatedAt: Date;
  createdBy: null;
  updatedBy: null;
  id: string;
  tenantId: string;
  name: string;
  description: string;
  scheduledDate: Date;
  assignedUserId: string;
  status: string;
  estimatedDistance: number;
  estimatedDuration: number;
  actualDistance: null;
  actualDuration: null;
  geometry: null;
  startLatitude: null;
  startLongitude: null;
  startedAt: null;
  completedAt: null;
  notes: null | string;
  cancelReason: null;
  assignedUser: AssignedUser;
  stopsCount: number;
}

export interface RoutesPaginatedResponse {
  routes: Route[]; // El backend devuelve 'routes' en vez de 'items'
  total: number;
  page: number;
  totalPages: number;
}

export interface AssignedUser {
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

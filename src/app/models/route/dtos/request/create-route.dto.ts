export interface CreateRouteDto {
  name: string;
  scheduledDate: string;
  description?: string;
  assignedUserId?: string;
  waypointIds?: string[];
  optimizeOrder?: boolean;
  startLatitud?: number;
  startLongitud?: number;
  notes?: string;
}

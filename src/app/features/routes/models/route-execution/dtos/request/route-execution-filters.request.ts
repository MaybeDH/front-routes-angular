import { RouteStatus } from "../../enums/route-status.enum";

export interface FindAllRouteExecutionsFilters {
  page?: number;
  limit?: number;
  status?: RouteStatus;
  scheduledDate?: string;
}
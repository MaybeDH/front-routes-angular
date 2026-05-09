import { RouteExecutionStatus } from "../response/route-execution-today";

export interface FindAllRouteExecutionsFilters {
  status?: RouteExecutionStatus;
  scheduledDate?: string;
  page?: number;
  limit?: number;
}

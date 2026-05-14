export interface KpiRoutes {
  completed: number;
  cancelled: number;
}

export interface KpiVisits {
  completed: number;
  failed_closed: number;
  failed_other: number;
  skipped: number;
}
export interface KpiData {
  routes: KpiRoutes;
  visits: KpiVisits;
}

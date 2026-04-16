export enum RouteStatus {
  PLANNED = 'planned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export const RouteStatusLabels: Record<RouteStatus, string> = {
  [RouteStatus.PLANNED]: 'Planificada',
  [RouteStatus.IN_PROGRESS]: 'En Progreso',
  [RouteStatus.COMPLETED]: 'Completada',
  [RouteStatus.CANCELLED]: 'Cancelada',
};

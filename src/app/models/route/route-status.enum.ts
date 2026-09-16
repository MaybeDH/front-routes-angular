export enum RouteStatus {
  PLANNED = 'planned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

import type { RtBadgeVariant } from '../../shared/components/rt-badge/rt-badge';

export const RouteStatusBadge: Record<RouteStatus, RtBadgeVariant> = {
  [RouteStatus.PLANNED]: 'info',
  [RouteStatus.IN_PROGRESS]: 'warning',
  [RouteStatus.COMPLETED]: 'success',
  [RouteStatus.CANCELLED]: 'danger',
};

export const RouteStatusLabel: Record<RouteStatus, string> = {
  [RouteStatus.PLANNED]: 'Planificada',
  [RouteStatus.IN_PROGRESS]: 'En curso',
  [RouteStatus.COMPLETED]: 'Completada',
  [RouteStatus.CANCELLED]: 'Cancelada',
};

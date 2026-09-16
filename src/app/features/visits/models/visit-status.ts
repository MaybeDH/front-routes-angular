export type VisitStatus =
  | 'completed' | 'in_progress' | 'pending'
  | 'skipped' | 'failed_other' | 'failed_closed';

export interface VisitStatusConfig {
  label: string;
  color: string;   // para el punto / barra
  badge: string;   // para el pill suave
}

export const VISIT_STATUS: Record<VisitStatus, VisitStatusConfig> = {
  completed:     { label: 'Completada',    color: 'bg-rt-success-500',  badge: 'bg-rt-success-50 text-rt-success-700 ring-rt-success-600/20' },
  in_progress:   { label: 'En curso',      color: 'bg-rt-info-500',   badge: 'bg-rt-info-50 text-rt-info-700 ring-rt-info-600/20' },
  pending:       { label: 'Pendiente',     color: 'bg-rt-warning-500', badge: 'bg-rt-warning-50 text-rt-warning-800 ring-rt-warning-600/20' },
  skipped:       { label: 'Omitida',       color: 'bg-rt-neutral-500',    badge: 'bg-rt-neutral-100 text-rt-neutral-700 ring-rt-neutral-600/20' },
  failed_other:        { label: 'Fallida por otro motivo',       color: 'bg-rt-danger-500',    badge: 'bg-rt-danger-50 text-rt-danger-700 ring-rt-danger-600/20' },
  failed_closed: { label: 'No completa: cerrada', color: 'bg-rt-warning-500', badge: 'bg-rt-warning-50 text-rt-warning-700 ring-rt-warning-600/20' },
};

const FALLBACK: VisitStatusConfig = {
  label: 'Estado desconocido', color: 'bg-rt-neutral-500', badge: 'bg-rt-neutral-100 text-rt-neutral-700 ring-rt-neutral-500/20',
};

export function visitStatusConfig(status: string | null | undefined): VisitStatusConfig {
  return (status && VISIT_STATUS[status as VisitStatus]) || FALLBACK;
}
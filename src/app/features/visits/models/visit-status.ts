export type VisitStatus =
  | 'completed' | 'in_progress' | 'pending'
  | 'skipped' | 'failed_other' | 'failed_closed';

export interface VisitStatusConfig {
  label: string;
  color: string;   // para el punto / barra
  badge: string;   // para el pill suave
}

export const VISIT_STATUS: Record<VisitStatus, VisitStatusConfig> = {
  completed:     { label: 'Completada',    color: 'bg-green-500',  badge: 'bg-green-50 text-green-700 ring-green-600/20' },
  in_progress:   { label: 'En curso',      color: 'bg-blue-500',   badge: 'bg-blue-50 text-blue-700 ring-blue-600/20' },
  pending:       { label: 'Pendiente',     color: 'bg-yellow-500', badge: 'bg-yellow-50 text-yellow-800 ring-yellow-600/20' },
  skipped:       { label: 'Omitida',       color: 'bg-purple-500',    badge: 'bg-purple-50 text-purple-700 ring-purple-600/20' },
  failed_other:        { label: 'Fallida por otro motivo',       color: 'bg-red-500',    badge: 'bg-red-50 text-red-700 ring-red-600/20' },
  failed_closed: { label: 'No completa: Cerrada', color: 'bg-orange-500', badge: 'bg-orange-50 text-orange-700 ring-orange-600/20' },
};

const FALLBACK: VisitStatusConfig = {
  label: 'Estado desconocido', color: 'bg-gray-500', badge: 'bg-gray-100 text-gray-700 ring-gray-500/20',
};

export function visitStatusConfig(status: string | null | undefined): VisitStatusConfig {
  return (status && VISIT_STATUS[status as VisitStatus]) || FALLBACK;
}
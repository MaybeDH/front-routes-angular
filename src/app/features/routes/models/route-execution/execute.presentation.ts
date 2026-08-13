import { PrimaryBtnAction } from './execute.types';

// Tablas de presentación del botón principal — única fuente de verdad por acción.

export const PRIMARY_BTN_ARIA: Record<PrimaryBtnAction, string> = {
  start: 'Iniciar ruta',
  starting: 'Iniciando ruta',
  'arrival-disabled': 'Llegada no disponible, fuera del radio',
  'arrival-enabled': 'Registrar llegada',
  'arrival-auto': 'Detección automática activa',
  'departure-waiting': 'Esperando tiempo mínimo de visita',
  departure: 'Registrar salida',
  'departure-auto': 'Aléjate del radio para registrar la salida',
  finish: 'Finalizar ruta',
};

export const PRIMARY_BTN_CLASSES: Record<PrimaryBtnAction, string> = {
  start:
    'border-rt-secondary-400 bg-(--rt-bg-surface) hover:bg-(--rt-bg-surface-secondary) hover:border-rt-secondary-300 shadow-[0_0_20px_rgba(106,164,230,0.15)] hover:shadow-[0_0_30px_rgba(106,164,230,0.3)]',
  starting: 'border-rt-secondary-600 bg-rt-secondary-950 opacity-60 cursor-not-allowed',
  'arrival-disabled': 'border-rt-neutral-600 bg-(--rt-bg-surface) opacity-50 cursor-not-allowed',
  'arrival-enabled':
    'border-rt-success-500 bg-(--rt-bg-surface) hover:bg-rt-success-950 hover:border-rt-success-400 shadow-[0_0_20px_rgba(74,222,128,0.15)] hover:shadow-[0_0_30px_rgba(74,222,128,0.3)]',
  'arrival-auto':
    'border-rt-secondary-500 bg-(--rt-bg-surface) shadow-[0_0_20px_rgba(106,164,230,0.15)]',
  'departure-waiting': 'border-rt-neutral-600 bg-(--rt-bg-surface) opacity-60 cursor-not-allowed',
  departure:
    'border-rt-danger-500 bg-(--rt-bg-surface) hover:bg-rt-danger-950 hover:border-rt-danger-400 shadow-[0_0_20px_rgba(248,113,113,0.2)] hover:shadow-[0_0_30px_rgba(248,113,113,0.35)]',
  'departure-auto':
    'border-rt-accent-500 bg-(--rt-bg-surface) shadow-[0_0_20px_rgba(250,204,21,0.15)]',
  finish:
    'border-rt-accent-400 bg-(--rt-bg-surface) hover:bg-(--rt-bg-surface-secondary) hover:border-rt-accent-300 shadow-[0_0_20px_rgba(250,204,21,0.15)] hover:shadow-[0_0_30px_rgba(250,204,21,0.3)]',
};
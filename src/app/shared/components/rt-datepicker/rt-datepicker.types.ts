// ============================================================
// TIPOS PARA RT-DATEPICKER
// Routes Design System — prefijo rt-
// ============================================================

/**
 * Valor del datepicker según valueFormat:
 * - 'iso': string YYYY-MM-DD
 * - 'date': Date object
 * - 'timestamp': number (epoch ms)
 * En range mode el valor es RtDateRange.
 */
export type RtDatepickerValue = Date | RtDateRange | string | number | null;

/** Rango de fechas para range mode */
export interface RtDateRange {
  start: Date | string | number | null;
  end: Date | string | number | null;
}

/** Evento emitido al cambiar la fecha seleccionada */
export interface RtDateChangeEvent {
  value: RtDatepickerValue;
  source: 'user' | 'programmatic';
}

/** Configuración de localización */
export interface RtDatepickerLocale {
  monthNames: string[];
  monthNamesShort: string[];
  dayNames: string[];
  dayNamesShort: string[];
  dayNamesMin: string[];
  firstDayOfWeek: 0 | 1;
  dateFormat: string;
  today: string;
  clear: string;
}

/**
 * Estructura de un día en la grilla del calendario.
 * Solo contiene datos estructurales; los estados de selección
 * se calculan con computed() para no mutar este objeto.
 */
export interface RtCalendarDay {
  date: Date;
  day: number;
  month: number;
  year: number;
  timestamp: number;
  isToday: boolean;
  isDisabled: boolean;
  isOtherMonth: boolean;
  isWeekend: boolean;
}

/** Vista activa del calendario */
export type RtCalendarView = 'days' | 'months';

/** Evento emitido al navegar entre meses */
export interface RtMonthChangeEvent {
  year: number;
  month: number;
}

/** Tamaños del trigger del datepicker */
export type RtDatepickerSize = 'sm' | 'md' | 'lg';

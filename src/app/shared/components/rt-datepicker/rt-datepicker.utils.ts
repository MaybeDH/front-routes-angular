// ============================================================
// UTILIDADES PARA RT-DATEPICKER
// Routes Design System — prefijo rt-
// ============================================================

import type { RtDatepickerLocale } from './rt-datepicker.types';

// ============================================================
// NORMALIZACIÓN DE FECHAS
// ============================================================

/**
 * Normaliza cualquier valor a Date | null.
 * Soporta: Date, string ISO (YYYY-MM-DD, YYYY-MM-DDTHH:mm), number (epoch ms),
 * null y undefined. Siempre trabaja en hora local para evitar desfases de zona.
 */
export function normalizeToDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'number') {
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === 'string') {
    // ISO date-only: YYYY-MM-DD → construir en hora local para evitar UTC offset
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [year, month, day] = value.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    // ISO datetime: YYYY-MM-DDTHH:mm... → extraer solo la parte de fecha
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const datePart = value.substring(0, 10);
      const [year, month, day] = datePart.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    // Fallback genérico
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

// ============================================================
// LOCALES
// ============================================================

export const RT_LOCALE_CONFIGS: Record<string, RtDatepickerLocale> = {
  'es-CO': {
    monthNames: [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ],
    monthNamesShort: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
    dayNames: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
    dayNamesShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    dayNamesMin: ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'],
    firstDayOfWeek: 0,
    dateFormat: 'dd/MM/yyyy',
    today: 'Hoy',
    clear: 'Borrar',
  },
  'es-ES': {
    monthNames: [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ],
    monthNamesShort: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
    dayNames: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
    dayNamesShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    dayNamesMin: ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'],
    firstDayOfWeek: 1,
    dateFormat: 'dd/MM/yyyy',
    today: 'Hoy',
    clear: 'Borrar',
  },
  'en-US': {
    monthNames: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
    monthNamesShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dayNamesMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    firstDayOfWeek: 0,
    dateFormat: 'MM/dd/yyyy',
    today: 'Today',
    clear: 'Clear',
  },
};

const DEFAULT_LOCALE = 'es-CO';

/** Devuelve la configuración de locale con fallback al default. */
export function getRtLocaleConfig(locale: string): RtDatepickerLocale {
  return RT_LOCALE_CONFIGS[locale] ?? RT_LOCALE_CONFIGS[DEFAULT_LOCALE];
}

// ============================================================
// FORMATEO DE FECHAS
// ============================================================

/** Serializa una fecha a string ISO local YYYY-MM-DD (sin desfase UTC). */
export function toRtISOString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Formatea una fecha según el patrón (dd, MM, yyyy). */
export function formatRtDate(date: Date, format: string): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return format.replace('dd', day).replace('MM', month).replace('yyyy', String(year));
}

// ============================================================
// COMPARACIÓN DE FECHAS
// ============================================================

/** Retorna true si dos fechas corresponden al mismo día calendario. */
export function isSameRtDay(date1: Date | null, date2: Date | null): boolean {
  if (!date1 || !date2) return false;
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

// ============================================================
// MANIPULACIÓN DE FECHAS
// ============================================================

/** Retorna una nueva Date con N días sumados/restados. */
export function addRtDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// ============================================================
// GENERACIÓN DE IDs ÚNICOS
// ============================================================

let _idCounter = 0;

/** Genera un ID único de componente (prefijo + contador + random). */
export function generateRtId(prefix = 'rt-dp'): string {
  return `${prefix}-${++_idCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

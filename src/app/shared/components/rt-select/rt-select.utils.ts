// ============================================================
// UTILIDADES PARA RT-SELECT — Routes Design System
// ============================================================

let idCounter = 0;

export function generateSelectId(prefix = 'rt-select'): string {
  return `${prefix}-${++idCounter}`;
}

export const SELECT_KEYS = {
  ARROW_DOWN: 'ArrowDown',
  ARROW_UP: 'ArrowUp',
  ENTER: 'Enter',
  SPACE: ' ',
  ESCAPE: 'Escape',
  TAB: 'Tab',
  HOME: 'Home',
  END: 'End',
} as const;

export function matchesSearch(text: string, query: string): boolean {
  const normalizedText = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const normalizedQuery = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return normalizedText.includes(normalizedQuery);
}

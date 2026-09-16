// ============================================================
// TIPOS PARA RT-SELECT — Routes Design System
// ============================================================

export interface RtSelectOptionGroup<T> {
  label: string;
  options: T[];
  disabled?: boolean;
}

export interface RtSelectChangeEvent<T> {
  value: T | T[] | null;
  source: 'user' | 'programmatic';
}

export interface RtSelectOptionContext<T> {
  $implicit: T;
  index: number;
  isSelected: boolean;
  isActive: boolean;
  isDisabled: boolean;
}

export interface RtSelectGroupContext<T> {
  $implicit: RtSelectOptionGroup<T>;
  index: number;
}

export type RtSelectSize = 'sm' | 'md' | 'lg';

export type ToastType = 'success' | 'error' | 'warning' | 'info';
export const ToastTypeDuration: Record<ToastType, number> = {
  success: 2500,
  error: 5000,
  warning: 5000,
  info: 4000,
};
export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}
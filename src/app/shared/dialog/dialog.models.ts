export enum DialogVariant {
  Warning = 'warning',
  Danger = 'danger',
}

export interface DialogConfig<T = unknown> {
  data?: T;
  disableClose?: boolean;
}

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: DialogVariant;
}

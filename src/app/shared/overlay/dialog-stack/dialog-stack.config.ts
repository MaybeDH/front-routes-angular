import { InjectionToken } from '@angular/core';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

export interface DialogStackConfig {
  title?: string;
  size?: DialogSize;
  disableClose?: boolean;
}

export interface DialogStackOpenOptions<TData = unknown> extends DialogStackConfig {
  data?: TData;
}

export const DIALOG_STACK_CONFIG = new InjectionToken<DialogStackConfig>('DialogStackConfig');

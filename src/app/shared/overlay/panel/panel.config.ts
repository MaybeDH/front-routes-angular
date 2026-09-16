import { InjectionToken } from '@angular/core';

export type PanelWidth = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface PanelConfig {
  title?: string;
  width?: PanelWidth;
  disableClose?: boolean;
}

export interface PanelOpenOptions<TData = unknown> extends PanelConfig {
  data?: TData;
}

export const PANEL_CONFIG = new InjectionToken<PanelConfig>('PanelConfig');

import { Injectable, Type, inject } from '@angular/core';
import { OverlayEngine } from '../overlay-engine.service';
import { OverlayRef } from '../overlay-ref';
import { PANEL_CONFIG, PanelOpenOptions } from './panel.config';
import { PanelContainerComponent } from './panel-container/panel-container.component';

@Injectable({ providedIn: 'root' })
export class PanelService {
  readonly #engine = inject(OverlayEngine);

  open<TData = unknown, TResult = unknown>(
    component: Type<unknown>,
    options?: PanelOpenOptions<TData>,
  ): OverlayRef<TResult> {
    const { data, ...config } = options ?? {};
    return this.#engine.open<TData, TResult>(PanelContainerComponent, component, {
      data,
      extraProviders: [{ provide: PANEL_CONFIG, useValue: config }],
    });
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { LeafletMapProvider } from '../map-provider/leaflet-map-provider';
import { MapProvider, MapViewOptions } from '../map-provider/map-provider';

/**
 * Componente primitivo de mapa.
 *
 * Responsabilidad única: montar un `MapProvider` sobre el DOM y entregarlo al
 * padre vía `ready`. Toda la lógica de negocio (markers, polylines, popups)
 * vive en el componente consumidor.
 *
 * ── QUÉ PROVEEDOR USA ──────────────────────────────────────────────────────
 * Por defecto, Leaflet. Una pantalla puede usar otro sin tocar este archivo,
 * declarándolo en sus propios `providers`:
 *
 * ```ts
 * @Component({
 *   providers: [{ provide: MapProvider, useClass: MapLibreMapProvider }],
 * })
 * ```
 *
 * Como la resolución sube por el injector de elementos, cada pantalla elige su
 * proveedor de forma independiente y pueden convivir distintos durante la
 * migración.
 */
@Component({
  selector: 'app-map-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block;height:100%' },
  template: `<div #mapEl style="height:100%;width:100%"></div>`,
})
export class MapContainer implements OnDestroy {
  readonly options = input<MapViewOptions>({});

  /** Mapa listo, expuesto a través del puerto. */
  readonly ready = output<MapProvider>();

  // ── Estado interno ─────────────────────────────────────────────────────────

  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');

  /**
   * Proveedor de la pantalla, o Leaflet como default de la aplicación.
   *
   * Es el ÚNICO punto del código compartido que nombra una librería concreta.
   * Para cambiar el default de toda la app se cambia esta línea; para cambiarlo
   * en una sola pantalla, esa pantalla declara `MapProvider` en sus `providers`.
   */
  private readonly provider = inject(MapProvider, { optional: true }) ?? new LeafletMapProvider();
  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  // ── Ciclo de vida ──────────────────────────────────────────────────────────

  constructor() {
    afterNextRender(async () => {
      await this.provider.mount(this.mapEl().nativeElement, this.options());

      // `mount()` es asíncrono (carga diferida de la librería y, en el caso de
      // MapLibre, espera del estilo), así que el componente puede haberse
      // destruido mientras tanto. Sin esta guarda quedaría vivo un mapa que ya
      // nadie va a destruir, y se emitiría `ready` sobre un componente muerto.
      if (this.destroyed) {
        this.provider.destroy();
        return;
      }

      this.ready.emit(this.provider);

      this.setupResizeObserver();
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.provider.destroy();
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private setupResizeObserver(): void {
    this.resizeObserver = new ResizeObserver(() => this.provider.resize());
    this.resizeObserver.observe(this.mapEl().nativeElement);
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';
import type * as L from 'leaflet';

export interface MapOptions {
  center?: L.LatLngExpression;
  zoom?: number;
}

/**
 * Componente primitivo de mapa.
 *
 * Responsabilidad única: inicializar Leaflet en el DOM y emitir la instancia
 * `L.Map` al padre vía `mapReady`. Toda la lógica de negocio (markers,
 * polylines, popups) vive en el componente consumidor.
 *
 * Leaflet se importa dinámicamente dentro de `afterNextRender` para garantizar:
 *  - Que el DOM existe antes de que Leaflet toque el elemento.
 *  - Que el bundle de Leaflet quede en el chunk lazy del componente cuando el
 *    padre lo carga con `@defer`.
 */
@Component({
  selector: 'app-map-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block;height:100%' },
  template: `<div #mapEl style="height:100%;width:100%"></div>`,
})
export class MapContainer implements OnDestroy {
  readonly options = input<MapOptions>({});
  readonly mapReady = output<L.Map>();

  // ── Estado interno ─────────────────────────────────────────────────────────

  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');
  private map: L.Map | null = null;
  private resizeObserver?: ResizeObserver;

  // ── Ciclo de vida ──────────────────────────────────────────────────────────

  constructor() {
    afterNextRender(async () => {
      // Importación dinámica: Leaflet solo se descarga cuando el componente
      // es realmente necesario (especialmente útil con @defer en el padre).
      const leafletModule = await import('leaflet');
      const L = (leafletModule.default ?? leafletModule) as typeof import('leaflet');
      this.initMap(L);
      this.setupResizeObserver();
    });
  }

  ngOnDestroy(): void {
    // Leaflet no se limpia solo — esto previene memory leaks.
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }

  // ── Inicialización ─────────────────────────────────────────────────────────

  private initMap(L: typeof import('leaflet')): void {
    const iconDefault = L.icon({
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
    });
    L.Marker.prototype.options.icon = iconDefault;

    const { center, zoom } = this.options();

    this.map = L.map(this.mapEl().nativeElement, {
      center: center ?? [-17.3895, -66.1568],
      zoom: zoom ?? 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(this.map);

    this.mapReady.emit(this.map as unknown as L.Map);
  }

  private setupResizeObserver(): void {
    this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
    this.resizeObserver.observe(this.mapEl().nativeElement);
  }
}

import 'leaflet/dist/leaflet.css';
import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';

export interface MapOptions {
  center?: L.LatLngExpression;
  zoom?: number;
  height?: string;
}

@Component({
  selector: 'app-map-container',
  styles: `
    :host {
      display: block;
      height: 100%;
    }
  `,
  imports: [],
  templateUrl: './map-container.html',
})
export class MapContainer implements OnDestroy {
  options = input<MapOptions>({});
  // Output: emite la instancia del mapa al padre
  mapReady = output<L.Map>();

  private mapEl = viewChild.required<ElementRef>('mapEl');
  private map: L.Map | null = null;
  private resizeObserver?: ResizeObserver;

  constructor() {
    // afterNextRender garantiza que el DOM existe antes de inicializar Leaflet
    afterNextRender(() => {
      this.initMap();
      this.setupResizeObserver();
    });
  }

  private initMap(): void {
    const iconDefault = L.icon({
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
    });
    L.Marker.prototype.options.icon = iconDefault;

    const opts = this.options();

    this.map = L.map(this.mapEl().nativeElement, {
      center: opts.center ?? [-17.3895, -66.1568], // Cochabamba por defecto
      zoom: opts.zoom ?? 13,
      zoomControl: true,
    });

    // Tiles de OpenStreetMap (gratuito, sin API key)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(this.map);
    setTimeout(() => {
      this.map?.invalidateSize();
    }, 0);
    // Emite la instancia para que el padre agregue capas
    this.mapReady.emit(this.map);
  }
  private setupResizeObserver(): void {
    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize();
    });

    this.resizeObserver.observe(this.mapEl().nativeElement);
  }

  ngOnDestroy(): void {
    // Crítico: Leaflet no se limpia solo, esto evita memory leaks
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }
}

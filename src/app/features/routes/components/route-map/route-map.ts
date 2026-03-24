import { Component, ChangeDetectionStrategy, input, effect, signal } from '@angular/core';

import * as L from 'leaflet';
import { RouteStop } from '../../../../models/route/route.model';
import {
  MapContainer,
  MapOptions,
} from '../../../../shared/components/maps/map-container/map-container';
import { LucideAngularModule, Map } from 'lucide-angular';
import {
  DEFAULT_MAP_OPTIONS,
  GEOJSON_LAT_INDEX,
  GEOJSON_LNG_INDEX,
} from '../../../../core/constants/map.constants';
import * as polylineDecoder from '@mapbox/polyline';

@Component({
  selector: 'app-route-map',
  imports: [MapContainer, LucideAngularModule],
  templateUrl: './route-map.html',
  styles: `
    :host {
      display: block;
      height: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteMap {
  protected readonly Map = Map;
  // ── Inputs ────────────────────────────────────────────────────────────────

  stops = input<RouteStop[]>([]);
  geometry = input<any>(null);
  mapOptions = input<MapOptions>(DEFAULT_MAP_OPTIONS);

  // ── Estado interno ────────────────────────────────────────────────────────

  private map = signal<L.Map | null>(null);
  private layers: L.Layer[] = [];

  // ── Effect: redibuja cuando cambian los stops ─────────────────────────────

  constructor() {
    effect(() => {
      const currentStops = this.stops();
      const currentGeometry = this.geometry();
      const currentMap = this.map();
      if (!currentMap) return;

      this.clearLayers();

      if (currentStops.length === 0) return;

      this.drawRoute(currentMap, currentStops, currentGeometry);
    });
  }

  // ── Callback: recibe instancia del mapa ───────────────────────────────────

  protected onMapReady(map: L.Map): void {
    this.map.set(map);
  }

  // ── Dibujar ruta ──────────────────────────────────────────────────────────

  private drawRoute(map: L.Map, stops: RouteStop[], geometry: string | null): void {
    const coords: L.LatLngExpression[] = stops.map((stop) => [
      stop.waypoint.location.coordinates[GEOJSON_LAT_INDEX], // latitud — GeoJSON: [lng, lat], Leaflet: [lat, lng]
      stop.waypoint.location.coordinates[GEOJSON_LNG_INDEX], // longitud
    ]);

    if (geometry) {
      const decoded = polylineDecoder.decode(geometry);
      const geoLayer = L.polyline(decoded, {
          color: '#3B82F6',
          weight: 3,
          // dashArray: '8, 8',
          opacity: 0.9,
        
      }).addTo(map);
      this.layers.push(geoLayer);
    } else {
      // Fallback: línea recta entre stops (geometry aún no calculado)
      const polyline = L.polyline(coords, {
        color: '#FACC15',
        weight: 3,
        dashArray: '8, 8',
        opacity: 0.9,
      }).addTo(map);
      this.layers.push(polyline);
    }

    // Markers numerados
    stops.forEach((stop, index) => {
      const marker = L.marker(coords[index] as L.LatLngExpression, {
        icon: this.buildNumberedIcon(stop.stopOrder ?? index + 1),
      })
        .bindPopup(this.buildPopupContent(stop))
        .addTo(map);

      this.layers.push(marker);
    });

    // Ajustar el zoom para que entren todos los markers
    map.fitBounds(L.latLngBounds(coords), { padding: [40, 40], animate: false });
  }

  // ── Icon numerado amarillo ────────────────────────────────────────────────

  private buildNumberedIcon(number: number): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `
        <div style="
          width: 32px;
          height: 32px;
          background: #FACC15;
          border: 2px solid #92400E;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 700;
          color: #1C1917;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        ">${number}</div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -18],
    });
  }

  // ── Popup content ─────────────────────────────────────────────────────────

  private buildPopupContent(stop: RouteStop): string {
    return `
      <div style="font-size:13px; min-width:160px;">
        <strong style="font-size:14px;">${stop.waypoint.name}</strong><br/>
        <span style="color:#6B7280;">${stop.waypoint.address}</span><br/>
        <span style="color:#6B7280;">${stop.waypoint.zone} · ${stop.waypoint.visitFrequency}</span>
        ${stop.waypoint.notes ? `<br/><em style="color:#9CA3AF;">${stop.waypoint.notes}</em>` : ''}
      </div>
    `;
  }

  // ── Limpiar capas anteriores ──────────────────────────────────────────────

  private clearLayers(): void {
    const currentMap = this.map();
    if (!currentMap) return;
    this.layers.forEach((layer) => currentMap.removeLayer(layer));
    this.layers = [];
  }
}

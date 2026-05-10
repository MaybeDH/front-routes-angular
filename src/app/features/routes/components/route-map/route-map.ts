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
  /** Posición GPS actual del repartidor. null = no mostrar. */
  currentPosition = input<GeolocationCoordinates | null>(null);
  /** false = solo markers, sin trazar línea entre paradas. */
  showPolyline = input<boolean>(true);

  completedStopIds = input<ReadonlySet<string>>(new Set());
  // En route-map.ts — agregar input
  focusStopId = input<string | null>(null);

  // ── Estado interno ────────────────────────────────────────────────────────

  private map = signal<L.Map | null>(null);
  private layers: L.Layer[] = [];
  /** Marker de posición actual — capa separada para no redibujar las paradas */
  private positionMarker: L.Marker | null = null;
  private accuracyCircle: L.Circle | null = null;

  // ── Effects ───────────────────────────────────────────────────────────────

  constructor() {
    // Redibuja ruta cuando cambian stops o geometría
    effect(() => {
      const currentStops = this.stops();
      const currentGeometry = this.geometry();
      const currentMap = this.map();
      if (!currentMap) return;

      this.clearLayers();

      if (currentStops.length === 0) return;

      this.drawRoute(currentMap, currentStops, currentGeometry, this.showPolyline());
    });

    // Actualiza el marker de posición GPS (independiente de los stops)
    effect(() => {
      const pos = this.currentPosition();
      const currentMap = this.map();
      if (!currentMap) return;

      if (!pos) {
        this.removePositionMarker(currentMap);
        return;
      }

      this.updatePositionMarker(currentMap, pos.latitude, pos.longitude, pos.accuracy ?? 0);
    });

    // En el constructor — agregar effect
    effect(() => {
      const stopId = this.focusStopId();
      const currentMap = this.map();
      if (!stopId || !currentMap) return;

      const stop = this.stops().find((s) => s.id === stopId);
      if (!stop) return;

      const coords = stop.waypoint.location.coordinates;
      const latlng = L.latLng(coords[GEOJSON_LAT_INDEX], coords[GEOJSON_LNG_INDEX]);

      currentMap.setView(latlng, 16, { animate: true });

      // Abrir popup del marker correspondiente
      this.layers.forEach((layer) => {
        if (layer instanceof L.Marker) {
          const markerLatLng = layer.getLatLng();
          if (
            Math.abs(markerLatLng.lat - latlng.lat) < 0.0001 &&
            Math.abs(markerLatLng.lng - latlng.lng) < 0.0001
          ) {
            layer.openPopup();
          }
        }
      });
    });
  }

  // ── Callback: recibe instancia del mapa ───────────────────────────────────

  protected onMapReady(map: L.Map): void {
    this.map.set(map);
  }

  // ── Dibujar ruta ──────────────────────────────────────────────────────────

  private drawRoute(
    map: L.Map,
    stops: RouteStop[],
    geometry: string | null,
    showPolyline: boolean,
  ): void {
    const coords: L.LatLngExpression[] = stops.map((stop) => [
      stop.waypoint.location.coordinates[GEOJSON_LAT_INDEX],
      stop.waypoint.location.coordinates[GEOJSON_LNG_INDEX],
    ]);

    if (showPolyline) {
      if (geometry) {
        const decoded = polylineDecoder.decode(geometry); // [[lat, lng], ...]

        /**
         * Dividimos la polyline en completada (gris) y pendiente (azul).
         *
         * Estrategia: buscamos el índice del punto decodificado más cercano
         * a la última parada completada, y cortamos ahí.
         *
         * ¿Por qué este enfoque?
         * La geometría OSRM no tiene marcadores de parada — es una cadena
         * continua de puntos. Encontrar el punto más cercano a la última
         * parada completada nos da un corte aproximado pero visualmente correcto.
         */
        const completedIds = this.completedStopIds();
        const lastCompletedIdx = stops.reduce(
          (last, stop, i) => (completedIds.has(stop.id) ? i : last),
          -1,
        );

        let splitAt = 0; // índice en decoded donde termina lo "completado"

        if (lastCompletedIdx >= 0) {
          const lastCoord = coords[lastCompletedIdx] as [number, number];
          let minDist = Infinity;
          decoded.forEach(([lat, lng], i) => {
            const d = Math.hypot(lat - lastCoord[0], lng - lastCoord[1]);
            if (d < minDist) {
              minDist = d;
              splitAt = i;
            }
          });
        }

        // Tramo completado — gris semitransparente
        if (splitAt > 0) {
          const donePart = L.polyline(decoded.slice(0, splitAt + 1), {
            color: '#6B7280',
            weight: 3,
            opacity: 0.5,
          }).addTo(map);
          this.layers.push(donePart);
        }

        // Tramo pendiente — azul
        const pendingPart = L.polyline(decoded.slice(splitAt), {
          color: '#3B82F6',
          weight: 3,
          opacity: 0.9,
        }).addTo(map);
        this.layers.push(pendingPart);
      } else {
        // Fallback sin OSRM — línea punteada amarilla (sin cambios)
        const polyline = L.polyline(coords, {
          color: '#FACC15',
          weight: 3,
          dashArray: '8, 8',
          opacity: 0.9,
        }).addTo(map);
        this.layers.push(polyline);
      }
    }

    // Markers — sin cambios
    stops.forEach((stop, index) => {
      const marker = L.marker(coords[index] as L.LatLngExpression, {
        icon: this.buildNumberedIcon(stop.stopOrder ?? index + 1),
      })
        .bindPopup(this.buildPopupContent(stop))
        .addTo(map);
      this.layers.push(marker);
    });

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

  // ── Marker de posición GPS ────────────────────────────────────────────────

  private updatePositionMarker(map: L.Map, lat: number, lng: number, accuracy: number): void {
    const latlng = L.latLng(lat, lng);

    if (this.positionMarker) {
      this.positionMarker.setLatLng(latlng);
      this.accuracyCircle?.setLatLng(latlng).setRadius(accuracy);
    } else {
      this.positionMarker = L.marker(latlng, {
        icon: this.buildPositionIcon(),
        zIndexOffset: 1000,
      }).addTo(map);

      if (accuracy > 0) {
        this.accuracyCircle = L.circle(latlng, {
          radius: accuracy,
          color: '#6AA4E6',
          fillColor: '#6AA4E6',
          fillOpacity: 0.12,
          weight: 1,
          dashArray: '4 4',
        }).addTo(map);
      }
    }
  }

  private removePositionMarker(map: L.Map): void {
    if (this.positionMarker) {
      map.removeLayer(this.positionMarker);
      this.positionMarker = null;
    }
    if (this.accuracyCircle) {
      map.removeLayer(this.accuracyCircle);
      this.accuracyCircle = null;
    }
  }

  private buildPositionIcon(): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `
        <div style="position:relative;width:20px;height:20px;">
          <div style="
            position:absolute;inset:0;
            background:#6AA4E6;border-radius:50%;
            opacity:0.35;animation:ping 1.8s ease-in-out infinite;
          "></div>
          <div style="
            position:absolute;inset:3px;
            background:#6AA4E6;border-radius:50%;
            border:2px solid #fff;
            box-shadow:0 0 6px rgba(106,164,230,0.8);
          "></div>
        </div>
        <style>
          @keyframes ping {
            0%,100%{transform:scale(1);opacity:.35}
            50%{transform:scale(1.8);opacity:0}
          }
        </style>
      `,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
  }

  // ── Limpiar capas anteriores ──────────────────────────────────────────────

  private clearLayers(): void {
    const currentMap = this.map();
    if (!currentMap) return;
    this.layers.forEach((layer) => currentMap.removeLayer(layer));
    this.layers = [];
  }
}

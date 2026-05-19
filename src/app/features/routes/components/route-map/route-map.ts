import { Component, ChangeDetectionStrategy, input, effect, signal } from '@angular/core';
import * as L from 'leaflet';
import * as polylineDecoder from '@mapbox/polyline';
import { Map as MapIcon, LucideAngularModule } from 'lucide-angular';
import { RouteStop } from '../../../../models/route/route.model';
import {
  MapContainer,
  MapOptions,
} from '../../../../shared/components/maps/map-container/map-container';
import {
  DEFAULT_MAP_OPTIONS,
  GEOJSON_LAT_INDEX,
  GEOJSON_LNG_INDEX,
} from '../../../../core/constants/map.constants';

// TODO: refactorizar input `stops` para usar MapStop[] en lugar de RouteStop[]
//       RouteStop es un tipo de dominio de ejecución; el mapa solo necesita coords + datos visuales.
//       Ver: map-stop.model.ts (pendiente de crear)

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
  //#region ICONS
  protected readonly MapIcon = MapIcon;
  //#endregion ICONS

  //#region INPUTS
  stops = input<RouteStop[]>([]);
  geometry = input<any>(null);
  mapOptions = input<MapOptions>(DEFAULT_MAP_OPTIONS);
  currentPosition = input<GeolocationCoordinates | null>(null);
  /** false = solo markers, sin trazar línea entre paradas */
  showPolyline = input<boolean>(true);
  completedStopIds = input<ReadonlySet<string>>(new Set());
  /** Centra el mapa y abre el popup del stop con este id */
  focusStopId = input<string | null>(null);
  //#endregion INPUTS
  /**
   * Posiciones en vivo de múltiples conductores (modo observador).
   * Cada entrada se renderiza como un marcador independiente identificado por userId.
   */
  driverPositions = input<
    ReadonlyArray<{
      userId: string;
      latitude: number;
      longitude: number;
      accuracy?: number;
      label?: string;
    }>
  >([]);

  //#region STATE
  private readonly map = signal<L.Map | null>(null);
  private layers: L.Layer[] = [];
  private positionMarker: L.Marker | null = null;
  private accuracyCircle: L.Circle | null = null;
  //#endregion STATE
  /** Markers por userId para modo observador */
  private driverMarkers = new Map<string, L.Marker>();

  //#region EFFECTS
  constructor() {
    effect(() => {
      const currentMap = this.map();
      if (!currentMap) return;

      this.clearLayers();
      const stops = this.stops();
      if (stops.length === 0) return;

      this.drawRoute(currentMap, stops, this.geometry(), this.showPolyline());
    });

    effect(() => {
      const currentMap = this.map();
      if (!currentMap) return;

      const pos = this.currentPosition();
      if (!pos) {
        this.removePositionMarker(currentMap);
        return;
      }

      this.updatePositionMarker(currentMap, pos.latitude, pos.longitude, pos.accuracy ?? 0);
    });

    effect(() => {
      const stopId = this.focusStopId();
      const currentMap = this.map();
      if (!stopId || !currentMap) return;

      const stop = this.stops().find((s) => s.id === stopId);
      if (!stop) return;

      const [lat, lng] = [
        stop.waypoint.location.coordinates[GEOJSON_LAT_INDEX],
        stop.waypoint.location.coordinates[GEOJSON_LNG_INDEX],
      ];
      const latlng = L.latLng(lat, lng);

      currentMap.setView(latlng, 16, { animate: true });
      this.openPopupAt(latlng);
      // Actualiza los markers multi-conductor (modo watch)
    });

    effect(() => {
      const drivers = this.driverPositions();
      const currentMap = this.map();
      if (!currentMap) return;
      this.syncDriverMarkers(currentMap, drivers);
    });
  }
  //#endregion EFFECTS

  //#region MAP READY
  protected onMapReady(map: L.Map): void {
    this.map.set(map);
  }
  //#endregion MAP READY

  //#region DRAW ROUTE
  private drawRoute(
    map: L.Map,
    stops: RouteStop[],
    geometry: string | null,
    showPolyline: boolean,
  ): void {
    const coords: L.LatLngExpression[] = stops.map((s) => [
      s.waypoint.location.coordinates[GEOJSON_LAT_INDEX],
      s.waypoint.location.coordinates[GEOJSON_LNG_INDEX],
    ]);

    if (showPolyline) {
      geometry
        ? this.drawOsrmPolyline(map, coords, geometry)
        : this.drawFallbackPolyline(map, coords);
    }

    stops.forEach((stop, i) => {
      const marker = L.marker(coords[i] as L.LatLngExpression, {
        icon: this.buildNumberedIcon(stop.stopOrder ?? i + 1),
      })
        .bindPopup(this.buildPopupContent(stop))
        .addTo(map);
      this.layers.push(marker);
    });

    map.fitBounds(L.latLngBounds(coords), { padding: [40, 40], animate: false });
  }

  private drawOsrmPolyline(map: L.Map, coords: L.LatLngExpression[], geometry: string): void {
    const decoded = polylineDecoder.decode(geometry);
    const completedIds = this.completedStopIds();
    const stops = this.stops();

    const lastCompletedIdx = stops.reduce(
      (last, stop, i) => (completedIds.has(stop.id) ? i : last),
      -1,
    );

    let splitAt = 0;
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

    if (splitAt > 0) {
      this.layers.push(
        L.polyline(decoded.slice(0, splitAt + 1), {
          color: '#6B7280',
          weight: 3,
          opacity: 0.5,
        }).addTo(map),
      );
    }
    this.layers.push(
      L.polyline(decoded.slice(splitAt), { color: '#3B82F6', weight: 3, opacity: 0.9 }).addTo(map),
    );
  }

  private drawFallbackPolyline(map: L.Map, coords: L.LatLngExpression[]): void {
    this.layers.push(
      L.polyline(coords, { color: '#FACC15', weight: 3, dashArray: '8, 8', opacity: 0.9 }).addTo(
        map,
      ),
    );
  }
  //#endregion DRAW ROUTE

  //#region MARKERS
  private openPopupAt(latlng: L.LatLng): void {
    this.layers.forEach((layer) => {
      if (!(layer instanceof L.Marker)) return;
      const ml = layer.getLatLng();
      if (Math.abs(ml.lat - latlng.lat) < 0.0001 && Math.abs(ml.lng - latlng.lng) < 0.0001) {
        layer.openPopup();
      }
    });
  }

  private buildNumberedIcon(number: number): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `
        <div style="
          width:32px;height:32px;background:#FACC15;
          border:2px solid #92400E;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          font-size:13px;font-weight:700;color:#1C1917;
          box-shadow:0 2px 6px rgba(0,0,0,0.3);
        ">${number}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -18],
    });
  }

  private buildPopupContent(stop: RouteStop): string {
    const address = stop.waypoint.address || '';
    const zone = stop.waypoint.zone || '';
    const freq = stop.waypoint.visitFrequency || '';
    const sep = zone && freq ? ' · ' : '';

    return `
      <div style="font-size:13px;min-width:160px;">
        <strong style="font-size:14px;">${stop.waypoint.name}</strong>
        ${address ? `<br/><span style="color:#6B7280;">${address}</span>` : ''}
        ${zone || freq ? `<br/><span style="color:#6B7280;">${zone}${sep}${freq}</span>` : ''}
        ${stop.waypoint.notes ? `<br/><em style="color:#9CA3AF;">${stop.waypoint.notes}</em>` : ''}
      </div>`;
  }
  //#endregion MARKERS

  //#region POSITION MARKER
  private updatePositionMarker(map: L.Map, lat: number, lng: number, accuracy: number): void {
    const latlng = L.latLng(lat, lng);

    if (this.positionMarker) {
      this.positionMarker.setLatLng(latlng);
      this.accuracyCircle?.setLatLng(latlng).setRadius(accuracy);
      return;
    }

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

  // ── Markers multi-conductor (modo watch) ──────────────────────────────────

  private syncDriverMarkers(
    map: L.Map,
    drivers: ReadonlyArray<{
      userId: string;
      latitude: number;
      longitude: number;
      accuracy?: number;
      label?: string;
    }>,
  ): void {
    const seen = new Set<string>();

    drivers.forEach((d) => {
      seen.add(d.userId);
      const latlng = L.latLng(d.latitude, d.longitude);
      const existing = this.driverMarkers.get(d.userId);
      if (existing) {
        existing.setLatLng(latlng);
        if (d.label) existing.bindTooltip(d.label, { permanent: false, direction: 'top' });
      } else {
        const marker = L.marker(latlng, {
          icon: this.buildDriverIcon(d.userId),
          zIndexOffset: 900,
        }).addTo(map);
        if (d.label) marker.bindTooltip(d.label, { permanent: false, direction: 'top' });
        this.driverMarkers.set(d.userId, marker);
      }
    });

    // Limpiar conductores que ya no están en la lista
    for (const [userId, marker] of this.driverMarkers.entries()) {
      if (!seen.has(userId)) {
        map.removeLayer(marker);
        this.driverMarkers.delete(userId);
      }
    }
  }

  /** Color determinista por userId para distinguir conductores. */
  private colorForUserId(userId: string): string {
    const palette = ['#22D3EE', '#A78BFA', '#F472B6', '#34D399', '#FBBF24', '#F87171', '#60A5FA'];
    let hash = 0;
    for (let i = 0; i < userId.length; i++) hash = (hash * 31 + userId.charCodeAt(i)) | 0;
    return palette[Math.abs(hash) % palette.length];
  }

  private buildDriverIcon(userId: string): L.DivIcon {
    const color = this.colorForUserId(userId);
    return L.divIcon({
      className: '',
      html: `
        <div style="position:relative;width:22px;height:22px;">
          <div style="
            position:absolute;inset:0;
            background:${color};border-radius:50%;
            opacity:0.30;animation:driverPing 1.6s ease-in-out infinite;
          "></div>
          <div style="
            position:absolute;inset:3px;
            background:${color};border-radius:50%;
            border:2px solid #fff;
            box-shadow:0 0 8px ${color}aa;
          "></div>
        </div>
        <style>
          @keyframes driverPing {
            0%,100%{transform:scale(1);opacity:.30}
            50%{transform:scale(1.9);opacity:0}
          }
        </style>
      `,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  }

  private buildPositionIcon(): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `
        <div style="position:relative;width:20px;height:20px;">
          <div style="position:absolute;inset:0;background:#6AA4E6;border-radius:50%;opacity:0.35;animation:ping 1.8s ease-in-out infinite;"></div>
          <div style="position:absolute;inset:3px;background:#6AA4E6;border-radius:50%;border:2px solid #fff;box-shadow:0 0 6px rgba(106,164,230,0.8);"></div>
        </div>
        <style>@keyframes ping{0%,100%{transform:scale(1);opacity:.35}50%{transform:scale(1.8);opacity:0}}</style>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
  }
  //#endregion POSITION MARKER

  //#region HELPERS
  private clearLayers(): void {
    const currentMap = this.map();
    if (!currentMap) return;
    this.layers.forEach((l) => currentMap.removeLayer(l));
    this.layers = [];
  }
  //#endregion HELPERS
}

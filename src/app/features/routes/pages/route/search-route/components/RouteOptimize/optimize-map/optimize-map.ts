import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import * as L from 'leaflet';
import * as polylineDecoder from '@mapbox/polyline';
import {
  MapContainer,
  MapOptions,
} from '../../../../../../../../shared/components/maps/map-container/map-container';
import { DEFAULT_MAP_OPTIONS } from '../../../../../../../../core/constants/map.constants';
import { OptimizeOrderStop } from '../../../../../../models/dtos/route-optimized-response.dto';

@Component({
  selector: 'app-optimize-map',
  imports: [MapContainer],
  templateUrl: './optimize-map.html',
  styles: [
    `
      :host {
        display: block;
        height: 100%;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OptimizeMap {
  //#region INPUTS
  stops = input<OptimizeOrderStop[]>([]);
  proposedGeometry = input<string | null>(null);
  currentGeometry = input<string | null>(null);
  warehouseStop = input<{ name: string; address: string; lat: number; lng: number } | null>(null);
  activeTab = input<'proposed' | 'prev'>('proposed');
  mapOptions = input<MapOptions>(DEFAULT_MAP_OPTIONS);
  //#endregion

  //#region STATE
  private readonly map = signal<L.Map | null>(null);
  private layers: L.Layer[] = [];
  //#endregion

  //#region EFFECTS
  constructor() {
    effect(() => {
      const currentMap = this.map();
      if (!currentMap) return;
      this.clearLayers();
      this.draw(currentMap);
    });
  }
  //#endregion

  //#region MAP READY
  protected onMapReady(map: L.Map): void {
    this.map.set(map);
  }
  //#endregion

  //#region DRAW
  private draw(map: L.Map): void {
    const stops = this.stops();
    const proposed = this.proposedGeometry();
    const current = this.currentGeometry();
    const warehouse = this.warehouseStop();
    const tab = this.activeTab();

    const allCoords: L.LatLngExpression[] = [];

    if (warehouse) {
      const whCoord: L.LatLngExpression = [warehouse.lat, warehouse.lng];
      allCoords.push(whCoord);
      this.drawWarehouseMarker(map, warehouse);
    }

    if (current) {
      const decoded = polylineDecoder.decode(current) as [number, number][];
      const coords: L.LatLngExpression[] = decoded.map(([lat, lng]) => L.latLng(lat, lng));
      const proposedOnTop = tab === 'proposed';
      const polyline = L.polyline(coords, {
        color: '#94a3b8',
        weight: 2,
        dashArray: '6,4',
        opacity: proposedOnTop ? 0.5 : 1,
      }).addTo(map);
      this.layers.push(polyline);
      if (!proposedOnTop) polyline.bringToFront();
      allCoords.push(...coords);
    }

    if (proposed) {
      const decoded = polylineDecoder.decode(proposed) as [number, number][];
      const coords: L.LatLngExpression[] = decoded.map(([lat, lng]) => L.latLng(lat, lng));
      const prevOnTop = tab === 'prev';
      const polyline = L.polyline(coords, {
        color: '#2563eb',
        weight: 3,
        opacity: prevOnTop ? 0.4 : 1,
      }).addTo(map);
      this.layers.push(polyline);
      if (!prevOnTop) polyline.bringToFront();
      allCoords.push(...coords);
    }
    const isProposed = tab === 'proposed';
    stops.forEach((stop) => {
      const coord: L.LatLngExpression = [stop.latitude, stop.longitude];
      allCoords.push(coord);

      // Propuesta: número = newOrder, color según moved (verde si se movió, azul si no).
      // Previa: número = currentOrder, color neutro (referencia, sin señal de comparación).
      const number = isProposed ? stop.newOrder : stop.currentOrder;
      const color = isProposed ? (stop.moved ? '#16a34a' : '#2563eb') : '#94a3b8';

      const marker = L.marker(coord, {
        icon: this.buildNumberedIcon(number, color),
        zIndexOffset: 100,
      })
        .bindTooltip(`${stop.name}`, { direction: 'top', offset: [0, -18] })
        .addTo(map);
      this.layers.push(marker);
    });

    if (allCoords.length > 0) {
      map.fitBounds(L.latLngBounds(allCoords), { padding: [40, 40], animate: false });
    }
  }
  //#endregion

  //#region MARKERS
  private drawWarehouseMarker(
    map: L.Map,
    wh: { name: string; address: string; lat: number; lng: number },
  ): void {
    const icon = L.divIcon({
      className: '',
      html: `
        <div style="
          width:34px;height:34px;background:#7c3aed;
          border:2px solid #5b21b6;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 2px 6px rgba(0,0,0,0.3);
        ">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 20V8l-10-5L2 8v12"/>
            <path d="M6 20V12h12v8"/>
            <path d="M2 20h20"/>
          </svg>
        </div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      tooltipAnchor: [0, -20],
    });

    const marker = L.marker([wh.lat, wh.lng], { icon, zIndexOffset: 200 })
      .bindTooltip(wh.name, { permanent: true, direction: 'top', offset: [0, -20] })
      .addTo(map);
    this.layers.push(marker);
  }

  private buildNumberedIcon(number: number, color: string): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `
        <div style="
          width:32px;height:32px;background:${color};
          border:2px solid #fff;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          font-size:13px;font-weight:700;color:#fff;
          box-shadow:0 2px 6px rgba(0,0,0,0.3);
        ">${number}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      tooltipAnchor: [0, -18],
    });
  }
  //#endregion

  //#region HELPERS
  private clearLayers(): void {
    const currentMap = this.map();
    if (!currentMap) return;
    this.layers.forEach((l) => currentMap.removeLayer(l));
    this.layers = [];
  }
  //#endregion
}

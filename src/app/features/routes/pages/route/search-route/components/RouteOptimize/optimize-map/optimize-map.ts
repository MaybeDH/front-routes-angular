import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';
import * as polylineDecoder from '@mapbox/polyline';
import { MapContainer } from '../../../../../../../../shared/components/maps/map-container/map-container';
import {
  GeoPoint,
  MapProvider,
  MapViewOptions,
  MarkerIcon,
} from '../../../../../../../../shared/components/maps/map-provider/map-provider';
import { DEFAULT_MAP_OPTIONS } from '../../../../../../../../core/constants/map.constants';
import { OptimizeOrderStop } from '../../../../../../models/dtos/route-optimized-response.dto';

/** Cualquier capa dibujada por este componente: se limpian todas igual. */
interface DrawnLayer {
  remove(): void;
}

/**
 * Orden de apilado de los dos recorridos superpuestos. El propuesto va siempre
 * arriba; la pestaña activa se distingue por opacidad, no por orden.
 */
const CURRENT_ROUTE_ELEVATION = 1;
const PROPOSED_ROUTE_ELEVATION = 2;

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
  mapOptions = input<MapViewOptions>(DEFAULT_MAP_OPTIONS);
  //#endregion

  //#region STATE
  private readonly map = signal<MapProvider | null>(null);
  private layers: DrawnLayer[] = [];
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
  protected onMapReady(map: MapProvider): void {
    this.map.set(map);
  }
  //#endregion

  //#region DRAW
  private draw(map: MapProvider): void {
    const stops = this.stops();
    const proposed = this.proposedGeometry();
    const current = this.currentGeometry();
    const warehouse = this.warehouseStop();
    const tab = this.activeTab();

    const allCoords: GeoPoint[] = [];

    if (warehouse) {
      allCoords.push({ lat: warehouse.lat, lng: warehouse.lng });
      this.drawWarehouseMarker(map, warehouse);
    }

    if (current) {
      const coords = this.decode(current);
      this.layers.push(
        map.addLine(coords, {
          color: '#94a3b8',
          weight: 2,
          dashArray: '6,4',
          opacity: tab === 'proposed' ? 0.5 : 1,
          elevation: CURRENT_ROUTE_ELEVATION,
        }),
      );
      allCoords.push(...coords);
    }

    if (proposed) {
      const coords = this.decode(proposed);
      this.layers.push(
        map.addLine(coords, {
          color: '#2563eb',
          weight: 3,
          opacity: tab === 'prev' ? 0.4 : 1,
          elevation: PROPOSED_ROUTE_ELEVATION,
        }),
      );
      allCoords.push(...coords);
    }

    const isProposed = tab === 'proposed';
    stops.forEach((stop) => {
      const coord: GeoPoint = { lat: stop.latitude, lng: stop.longitude };
      allCoords.push(coord);

      // Propuesta: número = newOrder, color según moved (verde si se movió, azul si no).
      // Previa: número = currentOrder, color neutro (referencia, sin señal de comparación).
      const number = isProposed ? stop.newOrder : stop.currentOrder;
      const color = isProposed ? (stop.moved ? '#16a34a' : '#2563eb') : '#94a3b8';

      const marker = map.addMarker(coord, {
        icon: this.buildNumberedIcon(number, color),
        elevation: 100,
      });
      marker.attachTooltip(`${stop.name}`, { direction: 'top', offsetPx: [0, -18] });
      this.layers.push(marker);
    });

    if (allCoords.length > 0) {
      map.fitToPoints(allCoords, { paddingPx: 40, animate: false });
    }
  }

  private decode(geometry: string): GeoPoint[] {
    return (polylineDecoder.decode(geometry) as [number, number][]).map(([lat, lng]) => ({
      lat,
      lng,
    }));
  }
  //#endregion

  //#region MARKERS
  private drawWarehouseMarker(
    map: MapProvider,
    wh: { name: string; address: string; lat: number; lng: number },
  ): void {
    const icon: MarkerIcon = {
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
      size: [34, 34],
      anchor: [17, 17],
      tooltipAnchor: [0, -20],
    };

    const marker = map.addMarker({ lat: wh.lat, lng: wh.lng }, { icon, elevation: 200 });
    marker.attachTooltip(wh.name, { permanent: true, direction: 'top', offsetPx: [0, -20] });
    this.layers.push(marker);
  }

  private buildNumberedIcon(number: number, color: string): MarkerIcon {
    return {
      html: `
        <div style="
          width:32px;height:32px;background:${color};
          border:2px solid #fff;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          font-size:13px;font-weight:700;color:#fff;
          box-shadow:0 2px 6px rgba(0,0,0,0.3);
        ">${number}</div>`,
      size: [32, 32],
      anchor: [16, 16],
      tooltipAnchor: [0, -18],
    };
  }
  //#endregion

  //#region HELPERS
  private clearLayers(): void {
    this.layers.forEach((layer) => layer.remove());
    this.layers = [];
  }
  //#endregion
}

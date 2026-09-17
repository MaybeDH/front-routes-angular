import {
  Component,
  ChangeDetectionStrategy,
  HostListener,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import * as polylineDecoder from '@mapbox/polyline';
import {
  Crosshair,
  EllipsisVertical,
  LoaderCircle,
  LocateFixed,
  LucideAngularModule,
  Map as MapIcon,
  Route as RouteIcon,
} from 'lucide-angular';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import {
  GeoPoint,
  MapAreaHandle,
  MapLineHandle,
  MapMarkerHandle,
  MapProvider,
  MapViewOptions,
  MarkerIcon,
} from '../../../../shared/components/maps/map-provider/map-provider';
import {
  DEFAULT_MAP_OPTIONS,
  GEOJSON_LAT_INDEX,
  GEOJSON_LNG_INDEX,
} from '../../../../core/constants/map.constants';
import { haversineDistance } from '../../../../core/services/geolocation.service';
import { RouteStop } from '../../../../models/route/route.model';

const FREQUENCY_LABEL: Record<string, string> = {
  daily: 'Diaria',
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
};

/** Cualquier capa dibujada por la ruta: se limpian todas igual. */
interface DrawnLayer {
  remove(): void;
}

/** Orden de apilado de los marcadores superpuestos. */
const POSITION_MARKER_ELEVATION = 1000;
const DRIVER_MARKER_ELEVATION = 900;

/** Parte del ícono del conductor que gira con el rumbo. */
const HEADING_ARROW_SELECTOR = '.driver-heading-arrow';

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
  protected readonly LocateFixedIcon = LocateFixed;
  protected readonly EllipsisVerticalIcon = EllipsisVertical;
  protected readonly LoaderIcon = LoaderCircle;
  protected readonly RouteIcon = RouteIcon;
  protected readonly CrosshairIcon = Crosshair;
  //#endregion ICONS

  //#region INPUTS
  stops = input<RouteStop[]>([]);

  geometry = input<any>(null);
  mapOptions = input<MapViewOptions>(DEFAULT_MAP_OPTIONS);
  currentPosition = input<GeolocationCoordinates | null>(null);
  /** false = solo markers, sin trazar línea entre paradas */
  showPolyline = input<boolean>(true);
  completedStopIds = input<ReadonlySet<string>>(new Set());
  /** Centra el mapa y abre el popup del stop con este id */
  focusStopId = input<string | null>(null);
  useOsrm = input(false);
  isRoutingLoading = input(false);
  showRoutingControl = input(false);
  /** Muestra las acciones de reordenar paradas pendientes (por ruta / por cercanía) */
  showReorderControls = input(false);
  isReordering = input(false);
  /** Señal barata (p.ej. navigator.onLine) para deshabilitar "ordenar por ruta" sin red */
  isRouteReorderAvailable = input(true);
  //#endregion INPUTS

  readonly toggleOsrm = output<void>();
  readonly reorderByRoute = output<void>();
  readonly reorderByProximity = output<void>();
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

  // #region Follow / rumbo / breadcrumb — estado
  readonly followMode = signal(true); // el mapa sigue al conductor
  private lastHeading = 0; // último rumbo conocido (deg)
  private breadcrumb: GeoPoint[] = []; // traza real recorrida
  private breadcrumbLine: MapLineHandle | null = null;
  private lastCrumb: GeoPoint | null = null; // para throttling por distancia
  private readonly MIN_CRUMB_METERS = 8; // no guardar puntos muy juntos
  // #endregion

  //#region STATE
  private readonly map = signal<MapProvider | null>(null);

  private layers: DrawnLayer[] = [];
  /** Marcador de cada parada, por id, para poder abrir su popup al enfocarla. */
  private stopMarkers = new Map<string, MapMarkerHandle>();
  private positionMarker: MapMarkerHandle | null = null;
  private accuracyArea: MapAreaHandle | null = null;
  //#endregion STATE
  /** Markers por userId para modo observador */
  private driverMarkers = new Map<string, MapMarkerHandle>();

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
        this.removePositionMarker();
        return;
      }

      this.updatePositionMarker(currentMap, pos); // flecha + área de precisión
      this.pushBreadcrumb(pos); // traza real recorrida
    });
    // Follow: el mapa sigue al conductor sin pelear con el usuario
    effect(() => {
      const currentMap = this.map();
      const pos = this.currentPosition();
      if (!currentMap || !pos || !this.followMode()) return;

      this.programmaticMove = true;
      currentMap.moveTo(
        { lat: pos.latitude, lng: pos.longitude },
        { animation: 'ease', durationMs: 400 },
      );
      setTimeout(() => (this.programmaticMove = false), 450);
    });
    effect(() => {
      const stopId = this.focusStopId();
      const currentMap = this.map();
      if (!stopId || !currentMap) return;

      const stop = this.stops().find((s) => s.id === stopId);
      if (!stop) return;

      currentMap.moveTo(this.coordinatesOf(stop), { zoom: 18, animation: 'ease' });
      this.stopMarkers.get(stopId)?.showPopup();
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
  protected onMapReady(map: MapProvider): void {
    this.map.set(map);
    this.wireFollowGuards(map);
  }
  //#endregion MAP READY

  //#region DRAW ROUTE
  private drawRoute(
    map: MapProvider,
    stops: RouteStop[],
    geometry: string | null,
    showPolyline: boolean,
  ): void {
    const coords: GeoPoint[] = stops.map((stop) => this.coordinatesOf(stop));

    if (showPolyline) {
      geometry
        ? this.drawOsrmPolyline(map, coords, geometry)
        : this.drawFallbackPolyline(map, coords);
    }

    stops.forEach((stop, i) => {
      const completedIds = this.completedStopIds();
      const isCompleted = completedIds.has(stop.id);
      const marker = map.addMarker(coords[i], {
        icon: this.buildNumberedIcon(stop.stopOrder ?? i + 1, stop.status, isCompleted),
      });
      marker.attachPopup({ html: this.buildPopupContent(stop) });
      this.layers.push(marker);
      this.stopMarkers.set(stop.id, marker);
    });

    // Si hay un foco explícito, centrar ese punto en lugar de ajustar bounds.
    if (!this.focusStopId()) {
      map.fitToPoints(coords, { paddingPx: 40, maxZoom: 18, animate: false });
    }
  }

  private drawOsrmPolyline(map: MapProvider, coords: GeoPoint[], geometry: string): void {
    const decoded = polylineDecoder.decode(geometry);
    const completedIds = this.completedStopIds();
    const stops = this.stops();

    const lastCompletedIdx = stops.reduce(
      (last, stop, i) => (completedIds.has(stop.id) ? i : last),
      -1,
    );

    let splitAt = 0;
    if (lastCompletedIdx >= 0) {
      const lastCoord = coords[lastCompletedIdx];
      let minDist = Infinity;
      decoded.forEach(([lat, lng], i) => {
        const d = Math.hypot(lat - lastCoord.lat, lng - lastCoord.lng);
        if (d < minDist) {
          minDist = d;
          splitAt = i;
        }
      });
    }

    const toPoints = (pairs: [number, number][]): GeoPoint[] =>
      pairs.map(([lat, lng]) => ({ lat, lng }));

    if (splitAt > 0) {
      this.layers.push(
        map.addLine(toPoints(decoded.slice(0, splitAt + 1)), {
          color: '#6B7280',
          weight: 3,
          opacity: 0.5,
        }),
      );
    }
    this.layers.push(
      map.addLine(toPoints(decoded.slice(splitAt)), {
        color: '#3B82F6',
        weight: 3,
        opacity: 0.9,
      }),
    );
  }

  private drawFallbackPolyline(map: MapProvider, coords: GeoPoint[]): void {
    this.layers.push(
      map.addLine(coords, { color: '#FACC15', weight: 3, dashArray: '8, 8', opacity: 0.9 }),
    );
  }
  //#endregion DRAW ROUTE

  //#region MARKERS
  private buildNumberedIcon(
    number: number,
    status: 'pending' | 'visited' | 'skipped' | string,
    completed = false,
  ): MarkerIcon {
    // Estilos por estado — colores amigables para mapa de ejecución
    let bg = '#FACC15';
    let border = '#92400E';
    let color = '#1C1917';

    if (completed || status === 'visited') {
      bg = '#DCFCE7';
      border = '#16A34A';
      color = '#065F46';
    } else if (status === 'skipped') {
      bg = '#FFEDD5';
      border = '#FB923C';
      color = '#92400E';
    }

    return {
      html: `
        <div style="
          width:32px;height:32px;background:${bg};
          border:2px solid ${border};border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          font-size:13px;font-weight:700;color:${color};
          box-shadow:0 2px 6px rgba(0,0,0,0.15);
        ">${number}</div>`,
      size: [32, 32],
      anchor: [16, 16],
      popupAnchor: [0, -18],
    };
  }

  private buildPopupContent(stop: RouteStop): string {
    const address = stop.waypoint.address || '';
    const zone = stop.waypoint.zone || '';
    const frequency = stop.waypoint.visitFrequency || '';
    const freq = FREQUENCY_LABEL[frequency] ?? frequency;
    const sep = zone && freq ? ' · ' : '';

    return `
      <div style="font-size:13px;min-width:160px;">
        <strong style="font-size:14px;">${stop.waypoint.name}</strong>
        ${address ? `<br/><span style="color:#6B7280;">${address}</span>` : ''}
        ${zone || freq ? `<br/><span style="color:#6B7280;">${zone}${sep}${freq}</span>` : ''}
        ${stop.waypoint.notes ? `<br/><em style="color:#9CA3AF;">${stop.waypoint.notes}</em>` : ''}
      </div>`;
  }

  private coordinatesOf(stop: RouteStop): GeoPoint {
    return {
      lat: stop.waypoint.location.coordinates[GEOJSON_LAT_INDEX],
      lng: stop.waypoint.location.coordinates[GEOJSON_LNG_INDEX],
    };
  }
  //#endregion MARKERS

  // #region Follow mode
  recenter(): void {
    const map = this.map();
    const pos = this.currentPosition();
    if (!map || !pos) return;

    this.followMode.set(true);
    this.programmaticMove = true;
    map.moveTo(
      { lat: pos.latitude, lng: pos.longitude },
      { zoom: Math.max(map.getZoom(), 17), animation: 'ease' },
    );
    setTimeout(() => (this.programmaticMove = false), 700);
  }

  protected closeActionMenu(menu: HTMLDetailsElement): void {
    menu.open = false;
  }

  @HostListener('document:click', ['$event.target'])
  protected closeActionMenuOnOutsideClick(target: EventTarget | null): void {
    if (target instanceof Element && target.closest('[data-route-map-actions]')) {
      return;
    }

    document
      .querySelectorAll<HTMLDetailsElement>('[data-route-map-actions][open]')
      .forEach((menu) => (menu.open = false));
  }

  @HostListener('document:keydown.escape')
  protected closeActionMenuOnEscape(): void {
    document
      .querySelectorAll<HTMLDetailsElement>('[data-route-map-actions][open]')
      .forEach((menu) => (menu.open = false));
  }

  /** Se llama una vez en onMapReady para detectar arrastre/zoom del usuario. */
  private wireFollowGuards(map: MapProvider): void {
    map.onUserInteraction((kind) => {
      // El arrastre siempre es humano. El zoom puede venir de un movimiento
      // hecho por código, y en ese caso no debe apagar el seguimiento.
      if (kind === 'pan' || !this.programmaticMove) {
        this.followMode.set(false);
      }
    });
  }
  private programmaticMove = false;
  // #endregion
  //#region POSITION MARKER
  private updatePositionMarker(map: MapProvider, coords: GeolocationCoordinates): void {
    const position: GeoPoint = { lat: coords.latitude, lng: coords.longitude };
    const accuracy = coords.accuracy ?? 0;

    // área de precisión (igual que antes)
    if (this.accuracyArea) {
      this.accuracyArea.setCenter(position);
      this.accuracyArea.setRadius(accuracy);
    } else if (accuracy > 0) {
      this.accuracyArea = map.addRadiusArea(position, accuracy, {
        color: '#6AA4E6',
        fillColor: '#6AA4E6',
        fillOpacity: 0.12,
        weight: 1,
        dashArray: '4 4',
      });
    }

    // rumbo: GPS si viene; si no, lo calculo por el breadcrumb
    let heading = this.lastHeading;
    if (coords.heading != null && !Number.isNaN(coords.heading)) {
      heading = coords.heading;
    } else if (this.lastCrumb) {
      heading = this.computeBearing(this.lastCrumb, position);
    }
    this.lastHeading = heading;

    // marcador flecha (reusa positionMarker: no recrea el icono en cada tick)
    if (!this.positionMarker) {
      this.positionMarker = map.addMarker(position, {
        icon: this.driverIcon(),
        elevation: POSITION_MARKER_ELEVATION,
        interactive: false,
      });
    } else {
      this.positionMarker.setPosition(position);
    }

    this.positionMarker.setRotation(heading);
  }

  private removePositionMarker(): void {
    this.positionMarker?.remove();
    this.positionMarker = null;
    this.accuracyArea?.remove();
    this.accuracyArea = null;
  }

  // ── Markers multi-conductor (modo watch) ──────────────────────────────────

  private syncDriverMarkers(
    map: MapProvider,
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
      const position: GeoPoint = { lat: d.latitude, lng: d.longitude };
      const existing = this.driverMarkers.get(d.userId);
      if (existing) {
        existing.setPosition(position);
        if (d.label) existing.attachTooltip(d.label, { permanent: false, direction: 'top' });
      } else {
        const marker = map.addMarker(position, {
          icon: this.buildDriverIcon(d.userId),
          elevation: DRIVER_MARKER_ELEVATION,
        });
        if (d.label) marker.attachTooltip(d.label, { permanent: false, direction: 'top' });
        this.driverMarkers.set(d.userId, marker);
      }
    });

    // Limpiar conductores que ya no están en la lista
    for (const [userId, marker] of this.driverMarkers.entries()) {
      if (!seen.has(userId)) {
        marker.remove();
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

  private buildDriverIcon(userId: string): MarkerIcon {
    const color = this.colorForUserId(userId);
    return {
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
      size: [22, 22],
      anchor: [11, 11],
    };
  }

  private driverIcon(): MarkerIcon {
    // estilos inline + <style> porque el mapa inyecta el DOM fuera de Angular
    // (la encapsulación Emulated no alcanzaría a estos elementos).
    // Es un único marcador, así que el keyframe se inyecta una sola vez.
    return {
      html: `
      <div style="position:relative;width:40px;height:40px;display:grid;place-items:center;">
        <span style="
          position:absolute;inset:0;margin:auto;width:40px;height:40px;
          border-radius:9999px;background:rgba(37,99,235,0.22);
          animation:driverHeadingPing 1.8s ease-out infinite;z-index:1;
        "></span>
        <div class="driver-heading-arrow" style="
          transition:transform .25s ease-out;transform-origin:center;
          z-index:2;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));
        ">
          <svg viewBox="0 0 24 24" width="22" height="22">
            <path d="M12 2 L19 20 L12 16 L5 20 Z"
                  fill="#2563eb" stroke="white" stroke-width="1.5"
                  stroke-linejoin="round"/>
          </svg>
        </div>
      </div>
      <style>
        @keyframes driverHeadingPing {
          0%{transform:scale(0.4);opacity:.8}
          100%{transform:scale(1.6);opacity:0}
        }
      </style>`,
      size: [40, 40],
      anchor: [20, 20],
      // Solo gira la aguja: el halo que late debe quedarse quieto.
      rotationTargetSelector: HEADING_ARROW_SELECTOR,
    };
  }

  private computeBearing(from: GeoPoint, to: GeoPoint): number {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const toDeg = (r: number) => (r * 180) / Math.PI;
    const dLon = toRad(to.lng - from.lng);
    const y = Math.sin(dLon) * Math.cos(toRad(to.lat));
    const x =
      Math.cos(toRad(from.lat)) * Math.sin(toRad(to.lat)) -
      Math.sin(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  private pushBreadcrumb(coords: GeolocationCoordinates): void {
    const map = this.map();
    if (!map) return;
    const position: GeoPoint = { lat: coords.latitude, lng: coords.longitude };

    // throttling: ignora ruido de GPS (puntos casi idénticos)
    if (
      this.lastCrumb &&
      haversineDistance(this.lastCrumb.lat, this.lastCrumb.lng, position.lat, position.lng) <
        this.MIN_CRUMB_METERS
    ) {
      return;
    }
    this.lastCrumb = position;
    this.breadcrumb.push(position);

    if (!this.breadcrumbLine) {
      this.breadcrumbLine = map.addLine(this.breadcrumb, {
        color: '#2563eb',
        weight: 3,
        opacity: 0.55,
        dashArray: '4 6', // punteado, para distinguirlo de la ruta planificada
        interactive: false,
      });
    } else {
      this.breadcrumbLine.setPoints(this.breadcrumb);
    }
  }

  /** Llamar al reiniciar/terminar la ejecución de la ruta. */
  clearBreadcrumb(): void {
    this.breadcrumb = [];
    this.lastCrumb = null;
    this.breadcrumbLine?.remove();
    this.breadcrumbLine = null;
  }
  //#endregion POSITION MARKER

  //#region HELPERS
  private clearLayers(): void {
    this.layers.forEach((layer) => layer.remove());
    this.layers = [];
    this.stopMarkers.clear();
  }
  //#endregion HELPERS
}

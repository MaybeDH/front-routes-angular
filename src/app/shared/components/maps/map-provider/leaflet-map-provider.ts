import { Injectable } from '@angular/core';
import type * as L from 'leaflet';
import {
  AreaStyle,
  CameraGesture,
  FitToPointsOptions,
  GeoPoint,
  LineStyle,
  MapAreaHandle,
  MapLineHandle,
  MapMarkerHandle,
  MapPopupHandle,
  MapProvider,
  MapViewOptions,
  MarkerIcon,
  MarkerOptions,
  MoveToOptions,
  PopupContent,
  PopupOptions,
  TooltipOptions,
  Unsubscribe,
  expandGeoBounds,
} from './map-provider';

/**
 * Adaptador de Leaflet para el puerto `MapProvider`.
 *
 * Acá vive todo lo que es propio de Leaflet y no debe filtrarse al resto de la
 * aplicación: el orden `[lat, lng]` de sus coordenadas, los `divIcon`, la capa
 * de tiles raster, la mutación global del ícono por defecto, el apilado de
 * trazados por `bringToFront()` y la rotación de marcadores vía DOM.
 *
 * La librería se importa de forma diferida dentro de `mount()` para que quede
 * en el chunk lazy del componente que la usa.
 */

/** Centro por defecto (Cochabamba), replica el comportamiento previo. */
const FALLBACK_CENTER: GeoPoint = { lat: -17.3895, lng: -66.1568 };
const FALLBACK_ZOOM = 13;

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const OSM_MAX_ZOOM = 19;

/**
 * Leaflet resuelve la URL del ícono por defecto relativa al CSS, lo que falla
 * con el bundling de Angular. La corrección es una mutación del prototipo, es
 * decir global y por única vez.
 */
let defaultIconPatched = false;

function patchDefaultIcon(lib: typeof import('leaflet')): void {
  if (defaultIconPatched) return;

  lib.Marker.prototype.options.icon = lib.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });

  defaultIconPatched = true;
}

function toLatLng(point: GeoPoint): L.LatLngTuple {
  return [point.lat, point.lng];
}

function toDivIcon(lib: typeof import('leaflet'), icon: MarkerIcon): L.DivIcon {
  return lib.divIcon({
    className: '',
    html: icon.html,
    iconSize: [icon.size[0], icon.size[1]],
    iconAnchor: [icon.anchor[0], icon.anchor[1]],
    popupAnchor: icon.popupAnchor ? [icon.popupAnchor[0], icon.popupAnchor[1]] : undefined,
    tooltipAnchor: icon.tooltipAnchor ? [icon.tooltipAnchor[0], icon.tooltipAnchor[1]] : undefined,
  });
}

class LeafletMarkerHandle implements MapMarkerHandle {
  /**
   * Leaflet no tiene rotación nativa de marcadores, así que hay que guardar el
   * rumbo y reaplicarlo por DOM cada vez que el ícono se vuelve a renderizar.
   */
  private rotationDegrees = 0;

  constructor(
    private readonly lib: typeof import('leaflet'),
    private readonly map: L.Map,
    private readonly marker: L.Marker,
    private rotationTargetSelector?: string,
  ) {}

  setPosition(point: GeoPoint): void {
    this.marker.setLatLng(toLatLng(point));
  }

  setIcon(icon: MarkerIcon): void {
    this.rotationTargetSelector = icon.rotationTargetSelector;
    // `setIcon` reemplaza el nodo del DOM, así que la rotación se pierde.
    this.marker.setIcon(toDivIcon(this.lib, icon));
    this.applyRotation();
  }

  setRotation(degrees: number): void {
    this.rotationDegrees = degrees;
    this.applyRotation();
  }

  attachPopup(content: PopupContent): void {
    if (content.element) {
      this.marker.bindPopup(content.element);
      return;
    }

    if (content.html != null) {
      this.marker.bindPopup(content.html);
    }
  }

  attachTooltip(text: string, options?: TooltipOptions): void {
    this.marker.bindTooltip(text, {
      permanent: options?.permanent,
      direction: options?.direction,
      offset: options?.offsetPx
        ? [options.offsetPx[0], options.offsetPx[1]]
        : undefined,
    });
  }

  showPopup(): void {
    this.marker.openPopup();
  }

  onDragEnd(handler: (point: GeoPoint) => void): Unsubscribe {
    const listener = () => {
      const position = this.marker.getLatLng();
      handler({ lat: position.lat, lng: position.lng });
    };

    this.marker.on('dragend', listener);
    return () => this.marker.off('dragend', listener);
  }

  remove(): void {
    this.map.removeLayer(this.marker);
  }

  private applyRotation(): void {
    const root = this.marker.getElement();
    if (!root) return;

    const target = this.rotationTargetSelector
      ? root.querySelector<HTMLElement>(this.rotationTargetSelector)
      : root;

    if (target) target.style.transform = `rotate(${this.rotationDegrees}deg)`;
  }
}

class LeafletLineHandle implements MapLineHandle {
  constructor(
    private readonly polyline: L.Polyline,
    private readonly onRemoved: (handle: LeafletLineHandle) => void,
  ) {}

  get layer(): L.Polyline {
    return this.polyline;
  }

  setPoints(points: readonly GeoPoint[]): void {
    this.polyline.setLatLngs(points.map(toLatLng));
  }

  remove(): void {
    this.polyline.remove();
    this.onRemoved(this);
  }
}

class LeafletAreaHandle implements MapAreaHandle {
  constructor(private readonly circle: L.Circle) {}

  setCenter(point: GeoPoint): void {
    this.circle.setLatLng(toLatLng(point));
  }

  setRadius(meters: number): void {
    this.circle.setRadius(meters);
  }

  remove(): void {
    this.circle.remove();
  }
}

class LeafletPopupHandle implements MapPopupHandle {
  constructor(
    private readonly map: L.Map,
    private readonly popup: L.Popup,
  ) {}

  open(): void {
    this.popup.openOn(this.map);
  }

  close(): void {
    this.popup.close();
  }

  onClose(handler: () => void): Unsubscribe {
    // Leaflet notifica el cierre de CUALQUIER popup, así que hay que filtrar
    // por identidad para no avisar por el de otro.
    const listener = (event: L.PopupEvent) => {
      if (event.popup === this.popup) handler();
    };

    this.map.on('popupclose', listener);
    return () => this.map.off('popupclose', listener);
  }

  remove(): void {
    this.popup.remove();
  }
}

@Injectable()
export class LeafletMapProvider extends MapProvider {
  private lib: typeof import('leaflet') | null = null;
  private map: L.Map | null = null;

  /** Trazados vivos con su orden de apilado, para poder reordenarlos. */
  private lines: Array<{ handle: LeafletLineHandle; elevation: number }> = [];

  async mount(container: HTMLElement, options?: MapViewOptions): Promise<void> {
    // Montar dos veces sobre el mismo contenedor rompe a Leaflet.
    this.destroy();

    const leafletModule = await import('leaflet');
    const lib = (leafletModule.default ?? leafletModule) as typeof import('leaflet');
    this.lib = lib;

    patchDefaultIcon(lib);

    const center = options?.center ?? FALLBACK_CENTER;

    this.map = lib.map(container, {
      center: toLatLng(center),
      zoom: options?.zoom ?? FALLBACK_ZOOM,
      zoomControl: true,
    });

    lib
      .tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: OSM_MAX_ZOOM })
      .addTo(this.map);
  }

  destroy(): void {
    // Leaflet no se limpia solo — esto previene memory leaks.
    this.lines = [];
    this.map?.remove();
    this.map = null;
  }

  resize(): void {
    this.map?.invalidateSize();
  }

  // ── Cámara ─────────────────────────────────────────────────────────────────

  getZoom(): number {
    return this.map?.getZoom() ?? FALLBACK_ZOOM;
  }

  moveTo(center: GeoPoint, options?: MoveToOptions): void {
    const map = this.map;
    if (!map) return;

    const target = toLatLng(center);
    const zoom = options?.zoom;
    // Leaflet mide las duraciones en segundos.
    const duration = options?.durationMs != null ? options.durationMs / 1000 : undefined;

    switch (options?.animation ?? 'none') {
      case 'fly':
        map.flyTo(target, zoom, { animate: true, duration });
        return;

      case 'ease':
        if (zoom == null) {
          map.panTo(target, { animate: true, duration });
        } else {
          map.setView(target, zoom, { animate: true, duration });
        }
        return;

      default:
        map.setView(target, zoom);
    }
  }

  fitToPoints(points: readonly GeoPoint[], options?: FitToPointsOptions): void {
    const map = this.map;
    const lib = this.lib;
    if (!map || !lib || points.length === 0) return;

    const framed =
      options?.expandRatio != null ? expandGeoBounds(points, options.expandRatio) : points;

    const bounds = lib.latLngBounds(framed.map(toLatLng));

    const fitOptions: L.FitBoundsOptions = {};
    if (options?.paddingPx != null) {
      fitOptions.padding = [options.paddingPx, options.paddingPx];
    }
    if (options?.maxZoom != null) {
      fitOptions.maxZoom = options.maxZoom;
    }
    if (options?.animate != null) {
      fitOptions.animate = options.animate;
    }

    map.fitBounds(bounds, fitOptions);
  }

  // ── Capas ──────────────────────────────────────────────────────────────────

  addMarker(point: GeoPoint, options?: MarkerOptions): MapMarkerHandle {
    const { map, lib } = this.requireMap('addMarker');

    const markerOptions: L.MarkerOptions = {};
    if (options?.icon) markerOptions.icon = toDivIcon(lib, options.icon);
    if (options?.interactive != null) markerOptions.interactive = options.interactive;
    if (options?.draggable != null) markerOptions.draggable = options.draggable;
    if (options?.elevation != null) markerOptions.zIndexOffset = options.elevation;

    const marker = lib.marker(toLatLng(point), markerOptions).addTo(map);

    return new LeafletMarkerHandle(lib, map, marker, options?.icon?.rotationTargetSelector);
  }

  addLine(points: readonly GeoPoint[], style: LineStyle): MapLineHandle {
    const { map, lib } = this.requireMap('addLine');

    const polyline = lib
      .polyline(points.map(toLatLng), {
        color: style.color,
        weight: style.weight,
        opacity: style.opacity,
        dashArray: style.dashArray,
        interactive: style.interactive,
      })
      .addTo(map);

    const handle = new LeafletLineHandle(polyline, (removed) => {
      this.lines = this.lines.filter((entry) => entry.handle !== removed);
    });

    this.lines.push({ handle, elevation: style.elevation ?? 0 });
    this.restackLines();

    return handle;
  }

  addRadiusArea(center: GeoPoint, radiusMeters: number, style: AreaStyle): MapAreaHandle {
    const { map, lib } = this.requireMap('addRadiusArea');

    // El radio de `L.circle` ya está en metros del terreno, que es justo la
    // semántica del puerto. Otros proveedores necesitan generar un polígono.
    const circle = lib
      .circle(toLatLng(center), {
        radius: radiusMeters,
        color: style.color,
        weight: style.weight,
        opacity: style.opacity,
        dashArray: style.dashArray,
        fillColor: style.fillColor,
        fillOpacity: style.fillOpacity,
      })
      .addTo(map);

    return new LeafletAreaHandle(circle);
  }

  openPopup(point: GeoPoint, content: PopupContent, options?: PopupOptions): MapPopupHandle {
    const { map, lib } = this.requireMap('openPopup');

    const popup = lib.popup({
      className: options?.className,
      closeOnClick: options?.closeOnClick,
    });

    popup.setLatLng(toLatLng(point));
    if (content.element) {
      popup.setContent(content.element);
    } else {
      popup.setContent(content.html ?? '');
    }
    popup.openOn(map);

    return new LeafletPopupHandle(map, popup);
  }

  // ── Eventos ────────────────────────────────────────────────────────────────

  onMapClick(handler: (point: GeoPoint) => void): Unsubscribe {
    const map = this.map;
    if (!map) return () => undefined;

    const listener = (event: L.LeafletMouseEvent) => {
      handler({ lat: event.latlng.lat, lng: event.latlng.lng });
    };

    map.on('click', listener);
    return () => map.off('click', listener);
  }

  onUserInteraction(handler: (kind: CameraGesture) => void): Unsubscribe {
    const map = this.map;
    if (!map) return () => undefined;

    // `dragstart` solo lo dispara un gesto humano, nunca `panTo`/`setView`.
    const onDrag = () => handler('pan');
    const onZoom = () => handler('zoom');

    map.on('dragstart', onDrag);
    map.on('zoomstart', onZoom);

    return () => {
      map.off('dragstart', onDrag);
      map.off('zoomstart', onZoom);
    };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  /**
   * Leaflet no expone un z-index por trazado: el orden lo define la posición
   * en el pane. Reordenar de menor a mayor elevación deja arriba al último.
   */
  private restackLines(): void {
    [...this.lines]
      .sort((a, b) => a.elevation - b.elevation)
      .forEach((entry) => entry.handle.layer.bringToFront());
  }

  private requireMap(operation: string): { map: L.Map; lib: typeof import('leaflet') } {
    if (!this.map || !this.lib) {
      throw new Error(`LeafletMapProvider.${operation}() se llamó antes de mount().`);
    }
    return { map: this.map, lib: this.lib };
  }
}

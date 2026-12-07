import { Injectable, InjectionToken, inject } from '@angular/core';
// Importado explícito y no como namespace global: el tsconfig de los tests no
// incluye los tipos ambientales de `@types/geojson`.
import type { Feature, LineString, Polygon } from 'geojson';
import type {
  GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  Popup as MapLibrePopup,
  PopupOptions as MapLibrePopupOptions,
  StyleSpecification,
} from 'maplibre-gl';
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
import { destinationPoint } from '../../../../core/services/geolocation.service';

/**
 * Adaptador de MapLibre GL JS para el puerto `MapProvider`.
 *
 * Acá vive todo lo propio de MapLibre: el orden `[lng, lat]` de sus
 * coordenadas, el modelo de fuentes y capas de estilo, la espera del evento
 * `load` antes de poder dibujar, y las tres cosas que MapLibre NO trae y hay
 * que construir (ver más abajo).
 *
 * ── LO QUE MAPLIBRE NO TIENE Y ACÁ SE RESUELVE ─────────────────────────────
 *  1. **Tooltips**: no existe el concepto. Se arman con un `Popup` sin botón
 *     de cierre, permanente o atado a `mouseenter`/`mouseleave`.
 *  2. **Círculos con radio en metros**: el tipo de capa `circle` mide el radio
 *     en PÍXELES y no escala con el zoom. Un radio real del terreno se dibuja
 *     como un polígono geodésico generado con `destinationPoint()`.
 *  3. **z-index por capa**: el orden lo da la posición en el estilo, así que
 *     `elevation` se traduce a `moveLayer()` para los trazados y a `z-index`
 *     de CSS para los marcadores, que son elementos del DOM.
 */

const FALLBACK_CENTER: GeoPoint = { lat: -17.3895, lng: -66.1568 };
const FALLBACK_ZOOM = 13;

/** Cantidad de lados del polígono con el que se aproxima un círculo. */
const CIRCLE_SEGMENTS = 64;

/**
 * Estilos vectoriales de OpenFreeMap: sin API key, sin cuota, y la atribución
 * (OpenFreeMap · OpenMapTiles · OpenStreetMap) viaja en su TileJSON, así que
 * MapLibre la muestra sola en el control de atribución.
 *
 * `positron` es el que usa la aplicación: es un basemap apagado, y por eso los
 * overlays propios —paradas numeradas, estados verde/rojo/amarillo, trazados,
 * anillos de precisión— se leen por encima sin competir con el mapa.
 * `liberty` y `bright` son coloridos; `dark` es la contraparte de `positron`.
 */
export const OPENFREEMAP_STYLES = {
  positron: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  bright: 'https://tiles.openfreemap.org/styles/bright',
} as const;

/**
 * Tiles raster de OpenStreetMap, los mismos que usa el adaptador de Leaflet.
 *
 * Ya no es el default, pero se mantiene exportado a propósito: un estilo
 * vectorial necesita bajar el JSON del estilo, el TileJSON, los glifos y los
 * sprites antes de dibujar, así que sin conexión no se ve NADA. Una pantalla
 * que tenga que funcionar offline puede proveer este estilo y quedarse con
 * tiles raster cacheables, mientras el resto usa vectorial.
 */
export const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

/**
 * Estilo del mapa. Sobrescribible por aplicación (en `app.config.ts`) o por
 * pantalla (en sus `providers`), sin tocar este archivo.
 */
export const MAPLIBRE_STYLE = new InjectionToken<StyleSpecification | string>('MAPLIBRE_STYLE', {
  providedIn: 'root',
  factory: () => OPENFREEMAP_STYLES.positron as string,
});

type LngLatTuple = [number, number];

function toLngLat(point: GeoPoint): LngLatTuple {
  return [point.lng, point.lat];
}

/**
 * El puerto ancla el ícono como SVG/Leaflet: píxeles desde su esquina superior
 * izquierda. MapLibre desplaza desde el CENTRO del elemento.
 *
 * Exportada para poder verificarla sin navegador.
 */
export function iconOffset(icon: MarkerIcon): [number, number] {
  return [icon.size[0] / 2 - icon.anchor[0], icon.size[1] / 2 - icon.anchor[1]];
}

/**
 * MapLibre expresa los guiones en múltiplos del ancho de línea, mientras que
 * el puerto los declara en píxeles (como SVG). Sin esta división, un patrón se
 * vería `weight` veces más largo de lo pedido.
 *
 * Exportada para poder verificarla sin navegador.
 */
export function toDashArray(dashArray: string, weight: number): number[] {
  return dashArray
    .split(/[\s,]+/)
    .map((piece) => parseFloat(piece))
    .filter((value) => Number.isFinite(value))
    .map((pixels) => pixels / weight);
}

/**
 * Polígono geodésico que aproxima un círculo de `meters` de radio.
 *
 * Exportada para poder verificarla sin navegador.
 */
export function circlePolygon(center: GeoPoint, meters: number): Feature<Polygon> {
  const ring: LngLatTuple[] = [];

  for (let i = 0; i <= CIRCLE_SEGMENTS; i++) {
    const bearing = (i * 360) / CIRCLE_SEGMENTS;
    const point = destinationPoint(center.lat, center.lng, meters, bearing);
    ring.push([point.lng, point.lat]);
  }

  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

function lineFeature(points: readonly GeoPoint[]): Feature<LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points.map(toLngLat) },
  };
}

/** `direction` describe dónde va la etiqueta; el `anchor` describe su borde pegado al punto. */
const TOOLTIP_ANCHOR: Record<
  NonNullable<TooltipOptions['direction']>,
  NonNullable<MapLibrePopupOptions['anchor']>
> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

class MapLibreMarkerHandle implements MapMarkerHandle {
  private rotationDegrees = 0;
  private popup: MapLibrePopup | null = null;
  private tooltip: MapLibrePopup | null = null;
  private tooltipPermanent = false;
  /** Bajas de los listeners del tooltip por hover, para poder re-vincularlo. */
  private tooltipListeners: Unsubscribe[] = [];

  constructor(
    private readonly lib: typeof import('maplibre-gl'),
    private readonly map: MapLibreMap,
    private readonly marker: MapLibreMarker,
    private icon?: MarkerIcon,
  ) {}

  setPosition(point: GeoPoint): void {
    this.marker.setLngLat(toLngLat(point));
    // Un tooltip permanente es un popup aparte: no sigue al marcador solo.
    if (this.tooltip && this.tooltipPermanent) this.tooltip.setLngLat(toLngLat(point));
  }

  setIcon(icon: MarkerIcon): void {
    this.icon = icon;
    applyIconToElement(this.marker.getElement(), icon);
    // Un ícono nuevo puede tener otro tamaño o ancla, así que el corrimiento
    // respecto del centro hay que recalcularlo.
    this.marker.setOffset(iconOffset(icon));
    this.applyRotation();
  }

  setRotation(degrees: number): void {
    this.rotationDegrees = degrees;
    this.applyRotation();
  }

  attachPopup(content: PopupContent): void {
    this.popup = buildPopup(this.lib, content, {
      offset: this.icon?.popupAnchor ? [...this.icon.popupAnchor] : undefined,
    });
    this.marker.setPopup(this.popup);
  }

  attachTooltip(text: string, options?: TooltipOptions): void {
    // Re-vincular es normal (p.ej. cada actualización de posición de un
    // conductor), así que lo anterior se desmonta antes de montar lo nuevo.
    this.detachTooltip();

    const offset = options?.offsetPx
      ? [options.offsetPx[0], options.offsetPx[1]]
      : this.icon?.tooltipAnchor
        ? [...this.icon.tooltipAnchor]
        : undefined;

    const tooltipOptions: MapLibrePopupOptions = {
      closeButton: false,
      closeOnClick: false,
      className: 'map-tooltip',
      focusAfterOpen: false,
    };
    if (options?.direction) {
      tooltipOptions.anchor = TOOLTIP_ANCHOR[options.direction];
    }
    if (offset) {
      tooltipOptions.offset = offset as MapLibrePopupOptions['offset'];
    }

    const tooltip = new this.lib.Popup(tooltipOptions).setText(text);

    this.tooltip = tooltip;
    this.tooltipPermanent = options?.permanent === true;

    tooltip.setLngLat(this.marker.getLngLat());

    if (this.tooltipPermanent) {
      tooltip.addTo(this.map);
      return;
    }

    // MapLibre no tiene tooltips: el comportamiento al pasar el puntero se
    // arma a mano sobre el elemento del marcador.
    const element = this.marker.getElement();
    const show = () => tooltip.setLngLat(this.marker.getLngLat()).addTo(this.map);
    const hide = () => tooltip.remove();

    element.addEventListener('mouseenter', show);
    element.addEventListener('mouseleave', hide);

    this.tooltipListeners = [
      () => element.removeEventListener('mouseenter', show),
      () => element.removeEventListener('mouseleave', hide),
    ];
  }

  private detachTooltip(): void {
    this.tooltipListeners.forEach((off) => off());
    this.tooltipListeners = [];
    this.tooltip?.remove();
    this.tooltip = null;
  }

  showPopup(): void {
    if (this.popup && !this.popup.isOpen()) {
      this.popup.setLngLat(this.marker.getLngLat()).addTo(this.map);
    }
  }

  onDragEnd(handler: (point: GeoPoint) => void): Unsubscribe {
    const listener = () => {
      const position = this.marker.getLngLat();
      handler({ lat: position.lat, lng: position.lng });
    };

    this.marker.on('dragend', listener);
    return () => this.marker.off('dragend', listener);
  }

  remove(): void {
    this.detachTooltip();
    this.popup?.remove();
    this.marker.remove();
  }

  private applyRotation(): void {
    const selector = this.icon?.rotationTargetSelector;

    if (!selector) {
      // Rotación nativa: MapLibre la compone con su propio `transform`.
      this.marker.setRotation(this.rotationDegrees);
      return;
    }

    // Con un objetivo interno se rota solo esa parte. Además es obligatorio no
    // tocar el `transform` del elemento raíz: MapLibre lo reescribe en cada
    // render para posicionar el marcador.
    const target = this.marker.getElement().querySelector<HTMLElement>(selector);
    if (target) target.style.transform = `rotate(${this.rotationDegrees}deg)`;
  }
}

class MapLibreLineHandle implements MapLineHandle {
  constructor(
    readonly layerId: string,
    private readonly map: MapLibreMap,
    private readonly onRemoved: (handle: MapLibreLineHandle) => void,
  ) {}

  setPoints(points: readonly GeoPoint[]): void {
    const source = this.map.getSource(this.layerId) as GeoJSONSource | undefined;
    source?.setData(lineFeature(points));
  }

  remove(): void {
    if (this.map.getLayer(this.layerId)) this.map.removeLayer(this.layerId);
    if (this.map.getSource(this.layerId)) this.map.removeSource(this.layerId);
    this.onRemoved(this);
  }
}

class MapLibreAreaHandle implements MapAreaHandle {
  constructor(
    private readonly map: MapLibreMap,
    private readonly sourceId: string,
    private readonly fillLayerId: string,
    private readonly outlineLayerId: string,
    private center: GeoPoint,
    private radiusMeters: number,
  ) {}

  setCenter(point: GeoPoint): void {
    this.center = point;
    this.redraw();
  }

  setRadius(meters: number): void {
    this.radiusMeters = meters;
    this.redraw();
  }

  remove(): void {
    if (this.map.getLayer(this.outlineLayerId)) this.map.removeLayer(this.outlineLayerId);
    if (this.map.getLayer(this.fillLayerId)) this.map.removeLayer(this.fillLayerId);
    if (this.map.getSource(this.sourceId)) this.map.removeSource(this.sourceId);
  }

  private redraw(): void {
    const source = this.map.getSource(this.sourceId) as GeoJSONSource | undefined;
    source?.setData(circlePolygon(this.center, this.radiusMeters));
  }
}

class MapLibrePopupHandle implements MapPopupHandle {
  constructor(
    private readonly map: MapLibreMap,
    private readonly popup: MapLibrePopup,
  ) {}

  open(): void {
    if (!this.popup.isOpen()) this.popup.addTo(this.map);
  }

  close(): void {
    this.popup.remove();
  }

  onClose(handler: () => void): Unsubscribe {
    // A diferencia de Leaflet, cada popup emite su propio cierre: no hace falta
    // filtrar por identidad.
    this.popup.on('close', handler);
    return () => this.popup.off('close', handler);
  }

  remove(): void {
    this.popup.remove();
  }
}

function applyIconToElement(element: HTMLElement, icon: MarkerIcon): void {
  element.style.width = `${icon.size[0]}px`;
  element.style.height = `${icon.size[1]}px`;
  element.innerHTML = icon.html;
}

function buildPopup(
  lib: typeof import('maplibre-gl'),
  content: PopupContent,
  options?: { className?: string; closeOnClick?: boolean; offset?: number[] },
): MapLibrePopup {
  // Las opciones se arman agregando SOLO las claves que tienen valor. MapLibre
  // mezcla las opciones recibidas sobre sus defaults copiando todas las claves
  // presentes, así que un `undefined` explícito pisa el default en lugar de
  // dejarlo. Con `offset` es peor: decide si aplicar su desplazamiento por
  // defecto con `'offset' in options`, de modo que pasar `offset: undefined`
  // deja el popup pisando al marcador.
  const popupOptions: MapLibrePopupOptions = {
    // Leaflet limita los popups a 300px y MapLibre a 240. Se igualan para que
    // el mismo contenido se vea igual con cualquier proveedor.
    maxWidth: '300px',
  };

  if (options?.className != null) popupOptions.className = options.className;
  if (options?.closeOnClick != null) popupOptions.closeOnClick = options.closeOnClick;
  if (options?.offset) popupOptions.offset = options.offset as MapLibrePopupOptions['offset'];

  const popup = new lib.Popup(popupOptions);

  if (content.element) {
    popup.setDOMContent(content.element);
  } else {
    popup.setHTML(content.html ?? '');
  }

  return popup;
}

/**
 * OJO con la asimetría respecto de `LeafletMapProvider`: este resuelve su
 * estilo por DI, así que SOLO se puede construir dentro de un contexto de
 * inyección (`useClass`). `new MapLibreMapProvider()` a mano falla.
 *
 * Importa si algún día se lo quiere como default de la aplicación: el fallback
 * de `MapContainer` hoy hace `new LeafletMapProvider()`, y ese `new` habría que
 * reemplazarlo por una resolución por DI.
 */
@Injectable()
export class MapLibreMapProvider extends MapProvider {
  private readonly style = inject(MAPLIBRE_STYLE);

  private lib: typeof import('maplibre-gl') | null = null;
  private map: MapLibreMap | null = null;

  /** Contador para generar ids únicos de fuentes y capas. */
  private layerSeq = 0;
  /** Trazados vivos con su orden de apilado, para poder reordenarlos. */
  private lines: Array<{ handle: MapLibreLineHandle; elevation: number }> = [];

  async mount(container: HTMLElement, options?: MapViewOptions): Promise<void> {
    this.destroy();

    // maplibre-gl v6 es ESM puro: exporta con nombre, sin `default`.
    const lib = await import('maplibre-gl');
    // Por defecto MapLibre busca el worker junto al chunk que lo importó, y esa
    // ruta no existe ni en el build ni en la caché de Vite de `ng serve`.
    // angular.json copia el worker (y su `maplibre-gl-shared.mjs`) a la raíz.
    lib.setWorkerUrl(new URL('maplibre-gl-worker.mjs', document.baseURI).href);
    this.lib = lib;

    const center = options?.center ?? FALLBACK_CENTER;

    const map = new lib.Map({
      container,
      style: this.style,
      center: toLngLat(center),
      zoom: options?.zoom ?? FALLBACK_ZOOM,
      attributionControl: { compact: false },
    });

    // Equivalente al `zoomControl` de Leaflet, en la misma esquina.
    map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-left');

    this.map = map;

    // Fuentes y capas solo se pueden agregar con el estilo ya cargado, así que
    // `mount()` no resuelve hasta entonces: el consumidor recibe un mapa usable.
    await new Promise<void>((resolve) => {
      if (map.loaded()) {
        resolve();
        return;
      }
      map.once('load', () => resolve());
    });
  }

  destroy(): void {
    this.lines = [];
    this.map?.remove();
    this.map = null;
  }

  resize(): void {
    this.map?.resize();
  }

  // ── Cámara ─────────────────────────────────────────────────────────────────

  getZoom(): number {
    return this.map?.getZoom() ?? FALLBACK_ZOOM;
  }

  moveTo(center: GeoPoint, options?: MoveToOptions): void {
    const map = this.map;
    if (!map) return;

    const target = { center: toLngLat(center), zoom: options?.zoom };
    const duration = options?.durationMs;

    switch (options?.animation ?? 'none') {
      case 'fly':
        map.flyTo({ ...target, duration });
        return;

      case 'ease':
        map.easeTo({ ...target, duration });
        return;

      default:
        map.jumpTo(target);
    }
  }

  fitToPoints(points: readonly GeoPoint[], options?: FitToPointsOptions): void {
    const map = this.map;
    const lib = this.lib;
    if (!map || !lib || points.length === 0) return;

    const framed =
      options?.expandRatio != null ? expandGeoBounds(points, options.expandRatio) : points;

    const bounds: LngLatBounds = framed.reduce(
      (acc, point) => acc.extend(toLngLat(point)),
      new lib.LngLatBounds(toLngLat(framed[0]), toLngLat(framed[0])),
    );

    map.fitBounds(bounds, {
      padding: options?.paddingPx ?? 0,
      maxZoom: options?.maxZoom,
      animate: options?.animate,
    });
  }

  // ── Capas ──────────────────────────────────────────────────────────────────

  addMarker(point: GeoPoint, options?: MarkerOptions): MapMarkerHandle {
    const { map, lib } = this.requireMap('addMarker');
    const icon = options?.icon;

    let element: HTMLElement | undefined;
    let offset: [number, number] | undefined;

    if (icon) {
      element = document.createElement('div');
      applyIconToElement(element, icon);
      offset = iconOffset(icon);
    }

    const marker = new lib.Marker({ element, offset, draggable: options?.draggable })
      .setLngLat(toLngLat(point))
      .addTo(map);

    const markerElement = marker.getElement();
    if (options?.interactive === false) markerElement.style.pointerEvents = 'none';
    // Los marcadores son nodos del DOM: su apilado es z-index, no orden de capa.
    if (options?.elevation != null) markerElement.style.zIndex = String(options.elevation);

    return new MapLibreMarkerHandle(lib, map, marker, icon);
  }

  addLine(points: readonly GeoPoint[], style: LineStyle): MapLineHandle {
    const { map } = this.requireMap('addLine');
    const id = `line-${++this.layerSeq}`;

    map.addSource(id, { type: 'geojson', data: lineFeature(points) });
    map.addLayer({
      id,
      type: 'line',
      source: id,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': style.color,
        'line-width': style.weight,
        'line-opacity': style.opacity ?? 1,
        ...(style.dashArray
          ? { 'line-dasharray': toDashArray(style.dashArray, style.weight) }
          : {}),
      },
    });

    const handle = new MapLibreLineHandle(id, map, (removed) => {
      this.lines = this.lines.filter((entry) => entry.handle !== removed);
    });

    this.lines.push({ handle, elevation: style.elevation ?? 0 });
    this.restackLines();

    return handle;
  }

  addRadiusArea(center: GeoPoint, radiusMeters: number, style: AreaStyle): MapAreaHandle {
    const { map } = this.requireMap('addRadiusArea');
    const sourceId = `area-${++this.layerSeq}`;
    const fillLayerId = `${sourceId}-fill`;
    const outlineLayerId = `${sourceId}-outline`;
    const weight = style.weight ?? 1;

    map.addSource(sourceId, { type: 'geojson', data: circlePolygon(center, radiusMeters) });

    map.addLayer({
      id: fillLayerId,
      type: 'fill',
      source: sourceId,
      paint: {
        'fill-color': style.fillColor ?? style.color,
        'fill-opacity': style.fillOpacity ?? 0,
      },
    });

    map.addLayer({
      id: outlineLayerId,
      type: 'line',
      source: sourceId,
      paint: {
        'line-color': style.color,
        'line-width': weight,
        'line-opacity': style.opacity ?? 1,
        ...(style.dashArray ? { 'line-dasharray': toDashArray(style.dashArray, weight) } : {}),
      },
    });

    return new MapLibreAreaHandle(
      map,
      sourceId,
      fillLayerId,
      outlineLayerId,
      center,
      radiusMeters,
    );
  }

  openPopup(point: GeoPoint, content: PopupContent, options?: PopupOptions): MapPopupHandle {
    const { map, lib } = this.requireMap('openPopup');

    const popup = buildPopup(lib, content, {
      className: options?.className,
      closeOnClick: options?.closeOnClick,
    });

    popup.setLngLat(toLngLat(point)).addTo(map);

    return new MapLibrePopupHandle(map, popup);
  }

  // ── Eventos ────────────────────────────────────────────────────────────────

  onMapClick(handler: (point: GeoPoint) => void): Unsubscribe {
    const map = this.map;
    if (!map) return () => undefined;

    const listener = (event: { lngLat: { lat: number; lng: number } }) => {
      handler({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    };

    map.on('click', listener);
    return () => map.off('click', listener);
  }

  onUserInteraction(handler: (kind: CameraGesture) => void): Unsubscribe {
    const map = this.map;
    if (!map) return () => undefined;

    // `dragstart` solo lo dispara un gesto humano, igual que en Leaflet.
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
   * En MapLibre el orden de dibujo es el orden de las capas en el estilo.
   * `moveLayer()` sin destino manda la capa al tope, así que recorrer de menor
   * a mayor elevación deja arriba a la más alta.
   */
  private restackLines(): void {
    const map = this.map;
    if (!map) return;

    [...this.lines]
      .sort((a, b) => a.elevation - b.elevation)
      .forEach((entry) => {
        if (map.getLayer(entry.handle.layerId)) map.moveLayer(entry.handle.layerId);
      });
  }

  private requireMap(operation: string): {
    map: MapLibreMap;
    lib: typeof import('maplibre-gl');
  } {
    if (!this.map || !this.lib) {
      throw new Error(`MapLibreMapProvider.${operation}() se llamó antes de mount().`);
    }
    return { map: this.map, lib: this.lib };
  }
}

/**
 * Puerto de mapas (Port/Adapter).
 *
 * Define el vocabulario con el que la aplicación habla de mapas, sin depender
 * de ninguna librería concreta. Cada librería (Leaflet hoy, MapLibre o Google
 * Maps mañana) se conecta implementando este contrato en su propio adaptador.
 *
 * `MapProvider` es una clase abstracta y no una interfaz a propósito: así tiene
 * identidad en tiempo de ejecución y sirve como token de DI de Angular sin
 * necesidad de un `InjectionToken` aparte.
 *
 * ── REGLA DE ADMISIÓN ──────────────────────────────────────────────────────
 * Antes de agregar un método acá, verificar que se pueda explicar sin nombrar
 * ninguna librería. Si para justificarlo hay que decir "porque Leaflet hace X",
 * no pertenece al puerto: pertenece al adaptador.
 *
 * Ejemplos de lo que quedó AFUERA por esta regla:
 *  - `bringToFront()`: es el modelo de capas de Leaflet. La intención real es
 *    "este trazado va por encima del otro" y se expresa con `elevation`.
 *  - Un círculo con radio en píxeles: Leaflet mide en metros y MapLibre en
 *    píxeles. La intención real es "un área de radio conocido en metros", y
 *    por eso existe `addRadiusArea()`.
 *  - Calcular distancias o rumbos: eso es geometría, no cartografía. Vive en
 *    `core/services/geolocation.service.ts`.
 *
 * ── CRECIMIENTO ────────────────────────────────────────────────────────────
 * Este puerto se extiende consumidor por consumidor: un método entra cuando
 * hay una pantalla real que lo necesita, nunca por anticipado.
 */

/** Cancela una suscripción a un evento del mapa. */
export type Unsubscribe = () => void;

/** Posición geográfica, independiente del proveedor. */
export interface GeoPoint {
  readonly lat: number;
  readonly lng: number;
}

/**
 * Ícono de marcador expresado como HTML, que es el denominador común entre
 * proveedores: todos aceptan contenido propio para dibujar un marcador.
 */
export interface MarkerIcon {
  readonly html: string;
  /** Ancho y alto en píxeles CSS. */
  readonly size: readonly [number, number];
  /** Punto del ícono que se apoya sobre la coordenada, en píxeles CSS. */
  readonly anchor: readonly [number, number];
  /** Desplazamiento del popup respecto del ancla, en píxeles CSS. */
  readonly popupAnchor?: readonly [number, number];
  /** Desplazamiento del tooltip respecto del ancla, en píxeles CSS. */
  readonly tooltipAnchor?: readonly [number, number];
  /**
   * Selector CSS del elemento interno que representa el rumbo.
   *
   * Sin esto, `setRotation()` rota el ícono completo. Con esto, rota solo esa
   * parte, que es lo que hace falta cuando el ícono combina una aguja con
   * decoración que no debe girar.
   */
  readonly rotationTargetSelector?: string;
}

/**
 * Contenido de un popup: HTML plano, o un elemento del DOM ya construido
 * (por ejemplo, un componente Angular montado por fuera del árbol).
 */
export interface PopupContent {
  readonly html?: string;
  readonly element?: HTMLElement;
}

/** Estado inicial de la cámara al montar el mapa. */
export interface MapViewOptions {
  readonly center?: GeoPoint;
  readonly zoom?: number;
}

/**
 * Cómo se llega al destino:
 *  - `none`: salto inmediato, sin animación.
 *  - `ease`: desplazamiento suave (seguir a un conductor, recentrar).
 *  - `fly`:  desplazamiento con zoom intermedio, para saltos largos.
 */
export type CameraAnimation = 'none' | 'ease' | 'fly';

export interface MoveToOptions {
  readonly zoom?: number;
  readonly animation?: CameraAnimation;
  /** Duración del desplazamiento. Solo aplica si hay animación. */
  readonly durationMs?: number;
}

export interface FitToPointsOptions {
  /** Margen entre los puntos y el borde del viewport, en píxeles CSS. */
  readonly paddingPx?: number;
  /**
   * Margen proporcional al tamaño del área que ocupan los puntos: `0.4` agrega
   * un 40% para cada lado. Se aplica sobre las coordenadas, antes de encuadrar,
   * así que no depende del tamaño del viewport ni del proveedor.
   */
  readonly expandRatio?: number;
  readonly maxZoom?: number;
  readonly animate?: boolean;
}

export interface TooltipOptions {
  /** `true` lo deja siempre visible en lugar de mostrarlo al pasar el puntero. */
  readonly permanent?: boolean;
  readonly direction?: 'top' | 'bottom' | 'left' | 'right';
  readonly offsetPx?: readonly [number, number];
}

export interface MarkerOptions {
  readonly icon?: MarkerIcon;
  /** `false` hace que el marcador ignore el puntero. Por defecto es `true`. */
  readonly interactive?: boolean;
  readonly draggable?: boolean;
  /**
   * Orden de apilado: a mayor valor, más arriba. Es un número sin unidad,
   * solo importa el orden relativo entre elementos del mismo mapa.
   */
  readonly elevation?: number;
}

export interface LineStyle {
  readonly color: string;
  readonly weight: number;
  readonly opacity?: number;
  /** Patrón de guiones, en el formato de `stroke-dasharray` de SVG. */
  readonly dashArray?: string;
  readonly interactive?: boolean;
  /** Orden de apilado entre trazados. Ver `MarkerOptions.elevation`. */
  readonly elevation?: number;
}

export interface AreaStyle {
  readonly color: string;
  readonly weight?: number;
  readonly opacity?: number;
  readonly dashArray?: string;
  readonly fillColor?: string;
  readonly fillOpacity?: number;
}

export interface PopupOptions {
  readonly className?: string;
  readonly closeOnClick?: boolean;
}

/** Gesto con el que el usuario mueve la cámara. */
export type CameraGesture = 'pan' | 'zoom';

/**
 * Referencia a un marcador ya dibujado. Se devuelve al crearlo y es la única
 * forma de mutarlo o quitarlo, para que el consumidor nunca toque el objeto
 * nativo del proveedor.
 */
export interface MapMarkerHandle {
  setPosition(point: GeoPoint): void;
  setIcon(icon: MarkerIcon): void;
  /** Rumbo en grados. Ver `MarkerIcon.rotationTargetSelector`. */
  setRotation(degrees: number): void;
  attachPopup(content: PopupContent): void;
  attachTooltip(text: string, options?: TooltipOptions): void;
  showPopup(): void;
  onDragEnd(handler: (point: GeoPoint) => void): Unsubscribe;
  remove(): void;
}

/** Referencia a un trazado (recorrido, tramo, conexión entre dos puntos). */
export interface MapLineHandle {
  setPoints(points: readonly GeoPoint[]): void;
  remove(): void;
}

/** Referencia a un área circular con radio en metros sobre el terreno. */
export interface MapAreaHandle {
  setCenter(point: GeoPoint): void;
  setRadius(meters: number): void;
  remove(): void;
}

/** Referencia a un popup que no cuelga de ningún marcador. */
export interface MapPopupHandle {
  open(): void;
  close(): void;
  onClose(handler: () => void): Unsubscribe;
  remove(): void;
}

export abstract class MapProvider {
  /**
   * Crea el mapa dentro del contenedor. Es asíncrono porque los adaptadores
   * cargan su librería de forma diferida. Volver a llamarlo destruye el mapa
   * anterior.
   */
  abstract mount(container: HTMLElement, options?: MapViewOptions): Promise<void>;

  /** Libera el mapa y sus recursos. Debe ser seguro llamarlo más de una vez. */
  abstract destroy(): void;

  /** Notifica que el contenedor cambió de tamaño. */
  abstract resize(): void;

  // ── Cámara ─────────────────────────────────────────────────────────────────

  abstract getZoom(): number;

  /** Lleva la cámara a un punto. */
  abstract moveTo(center: GeoPoint, options?: MoveToOptions): void;

  /** Encuadra la cámara para que todos los puntos queden visibles. */
  abstract fitToPoints(points: readonly GeoPoint[], options?: FitToPointsOptions): void;

  // ── Capas ──────────────────────────────────────────────────────────────────

  /** Dibuja un marcador y devuelve su referencia. */
  abstract addMarker(point: GeoPoint, options?: MarkerOptions): MapMarkerHandle;

  /** Dibuja un trazado que une una serie de puntos. */
  abstract addLine(points: readonly GeoPoint[], style: LineStyle): MapLineHandle;

  /** Dibuja un área circular cuyo radio está expresado en metros del terreno. */
  abstract addRadiusArea(center: GeoPoint, radiusMeters: number, style: AreaStyle): MapAreaHandle;

  /** Abre un popup suelto, anclado a una coordenada y no a un marcador. */
  abstract openPopup(
    point: GeoPoint,
    content: PopupContent,
    options?: PopupOptions,
  ): MapPopupHandle;

  // ── Eventos ────────────────────────────────────────────────────────────────

  /** Clic del usuario sobre el mapa. */
  abstract onMapClick(handler: (point: GeoPoint) => void): Unsubscribe;

  /**
   * El usuario tomó control de la cámara. Se informa el tipo de gesto porque
   * no siempre se tratan igual: un arrastre es inequívocamente humano, pero un
   * zoom también puede originarse en código y el consumidor suele necesitar
   * distinguirlo.
   */
  abstract onUserInteraction(handler: (kind: CameraGesture) => void): Unsubscribe;
}

// ── Utilidades compartidas entre adaptadores ─────────────────────────────────

/**
 * Expande la caja que contiene a `points` en una proporción de su propio
 * tamaño y devuelve sus dos esquinas. Es aritmética sobre coordenadas, así que
 * cualquier adaptador puede reutilizarla para implementar `expandRatio`.
 */
export function expandGeoBounds(
  points: readonly GeoPoint[],
  ratio: number,
): readonly GeoPoint[] {
  if (points.length === 0) return points;

  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);

  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);

  const latBuffer = Math.abs(north - south) * ratio;
  const lngBuffer = Math.abs(east - west) * ratio;

  return [
    { lat: south - latBuffer, lng: west - lngBuffer },
    { lat: north + latBuffer, lng: east + lngBuffer },
  ];
}

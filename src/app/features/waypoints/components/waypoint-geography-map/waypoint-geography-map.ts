import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  createComponent,
  DestroyRef,
  effect,
  EnvironmentInjector,
  inject,
  input,
  inputBinding,
  output,
  outputBinding,
  signal,
} from '@angular/core';

import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';

import {
  GeoPoint,
  MapMarkerHandle,
  MapProvider,
  MarkerIcon,
} from '../../../../shared/components/maps/map-provider/map-provider';
import { MapLibreMapProvider } from '../../../../shared/components/maps/map-provider/maplibre-map-provider';

import {
  DEFAULT_MAP_OPTIONS,
  GEOJSON_LAT_INDEX,
  GEOJSON_LNG_INDEX,
} from '../../../../core/constants/map.constants';

import { Waypoint } from '../../../../models/waypoint/waypoint.model';

import { WaypointGeographyPopup } from './waypoint-geography-popup/waypoint-geography-popup';
import { LocateFixed, LucideAngularModule, MapPinned } from 'lucide-angular';

@Component({
  selector: 'app-waypoint-geography-map',
  imports: [MapContainer, LucideAngularModule],
  templateUrl: './waypoint-geography-map.html',
  styles: ':host { display: block; height: 100%; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Segunda pantalla en MapLibre. Es la que monta un componente Angular vivo
  // como contenido del popup, así que es la prueba real del puerto.
  providers: [{ provide: MapProvider, useClass: MapLibreMapProvider }],
})
export class WaypointGeographyMap {
  readonly waypoints = input<Waypoint[]>([]);

  readonly mapOptions = DEFAULT_MAP_OPTIONS;

  readonly edit = output<Waypoint>();
  readonly remove = output<Waypoint>();
  readonly history = output<Waypoint>();

  protected readonly LocateFixed = LocateFixed;
  protected readonly MapPinned = MapPinned;
  protected readonly gpsLoading = signal(false);
  protected readonly gpsError = signal<string | null>(null);

  private readonly applicationRef = inject(ApplicationRef);
  private readonly environmentInjector = inject(EnvironmentInjector);
  private readonly destroyRef = inject(DestroyRef);

  private map: MapProvider | null = null;

  private markers: MapMarkerHandle[] = [];

  private myLocationMarker: MapMarkerHandle | null = null;

  private popupComponents: ComponentRef<WaypointGeographyPopup>[] = [];

  constructor() {
    effect(() => {
      if (this.map) {
        this.renderMarkers(this.map, this.waypoints());
      }
    });

    this.destroyRef.onDestroy(() => {
      this.destroyPopupComponents();
      this.myLocationMarker?.remove();
    });
  }

  protected onMapReady(map: MapProvider): void {
    this.map = map;

    this.renderMarkers(map, this.waypoints());
  }

  protected useMyLocation(): void {
    if (!navigator.geolocation) {
      this.gpsError.set('Tu navegador no soporta geolocalización.');
      return;
    }

    this.gpsLoading.set(true);
    this.gpsError.set(null);

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const coordinates: GeoPoint = { lat: coords.latitude, lng: coords.longitude };
        const icon: MarkerIcon = {
          html: '<div style="width:18px;height:18px;border:3px solid #fff;border-radius:50%;background:#2563eb;box-shadow:0 0 0 5px rgba(37,99,235,.25),0 2px 5px rgba(0,0,0,.3)"></div>',
          size: [18, 18],
          anchor: [9, 9],
        };

        if (this.myLocationMarker) {
          this.myLocationMarker.setPosition(coordinates);
          this.myLocationMarker.setIcon(icon);
        } else if (this.map) {
          this.myLocationMarker = this.map.addMarker(coordinates, { icon, elevation: 1000 });
        }

        this.map?.moveTo(coordinates, { zoom: 16, animation: 'fly', durationMs: 1200 });
        this.gpsLoading.set(false);
      },
      (error) => {
        const messages: Record<number, string> = {
          1: 'Permiso de ubicación denegado.',
          2: 'Ubicación no disponible.',
          3: 'Tiempo de espera agotado.',
        };
        this.gpsError.set(messages[error.code] ?? 'No se pudo obtener tu ubicación.');
        this.gpsLoading.set(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  protected recenterWaypoints(): void {
    if (!this.map) return;

    const visibleWaypoints = this.waypoints().filter((waypoint) => this.hasCoordinates(waypoint));

    this.fitWaypoints(this.map, visibleWaypoints);
  }

  private renderMarkers(map: MapProvider, waypoints: Waypoint[]): void {
    this.destroyPopupComponents();

    this.markers.forEach((marker) => marker.remove());

    this.markers = [];

    const visibleWaypoints = waypoints.filter((waypoint) => this.hasCoordinates(waypoint));

    visibleWaypoints.forEach((waypoint) => {
      const marker = map.addMarker(this.coordinatesOf(waypoint));

      const popupElement = this.createPopup(map, waypoint);

      marker.attachPopup({ element: popupElement });

      this.markers.push(marker);
    });

    this.fitWaypoints(map, visibleWaypoints);
  }

  private fitWaypoints(map: MapProvider, waypoints: Waypoint[]): void {
    if (waypoints.length === 1) {
      map.moveTo(this.coordinatesOf(waypoints[0]), { zoom: 15, animation: 'ease' });
    } else if (waypoints.length > 1) {
      map.fitToPoints(
        waypoints.map((waypoint) => this.coordinatesOf(waypoint)),
        { paddingPx: 32, maxZoom: 15, animate: true },
      );
    }
  }

  private createPopup(map: MapProvider, waypoint: Waypoint): HTMLElement {
    const hostElement = document.createElement('div');

    const popupRef = createComponent(WaypointGeographyPopup, {
      environmentInjector: this.environmentInjector,
      hostElement,

      bindings: [
        inputBinding('waypoint', () => waypoint),

        outputBinding('edit', () => {
          this.edit.emit(waypoint);
        }),

        outputBinding('remove', () => {
          this.remove.emit(waypoint);
        }),

        outputBinding('history', () => {
          this.history.emit(waypoint);
        }),

        outputBinding('locate', () => {
          map.moveTo(this.coordinatesOf(waypoint), { zoom: 15 });
        }),
      ],
    });

    this.applicationRef.attachView(popupRef.hostView);

    popupRef.changeDetectorRef.detectChanges();

    this.popupComponents.push(popupRef);

    return hostElement;
  }

  private destroyPopupComponents(): void {
    this.popupComponents.forEach((popupRef) => {
      this.applicationRef.detachView(popupRef.hostView);

      popupRef.destroy();
    });

    this.popupComponents = [];
  }

  private coordinatesOf(waypoint: Waypoint): GeoPoint {
    return {
      lat: waypoint.location.coordinates[GEOJSON_LAT_INDEX],
      lng: waypoint.location.coordinates[GEOJSON_LNG_INDEX],
    };
  }

  private hasCoordinates(waypoint: Waypoint): boolean {
    const coordinates = waypoint.location?.coordinates;

    return coordinates?.length >= 2 && coordinates.every(Number.isFinite);
  }
}

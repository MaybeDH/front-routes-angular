import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import * as L from 'leaflet';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import { DEFAULT_MAP_OPTIONS, GEOJSON_LAT_INDEX, GEOJSON_LNG_INDEX } from '../../../../core/constants/map.constants';
import { Waypoint } from '../../../../models/waypoint/waypoint.model';

@Component({
  selector: 'app-waypoint-geography-map',
  imports: [MapContainer],
  template: '<app-map-container [options]="mapOptions" (mapReady)="onMapReady($event)" />',
  styles: ':host { display: block; height: 100%; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaypointGeographyMap {
  readonly waypoints = input<Waypoint[]>([]);
  readonly mapOptions = DEFAULT_MAP_OPTIONS;
  readonly edit = output<Waypoint>();
  readonly remove = output<Waypoint>();
  readonly history = output<Waypoint>();

  private map: L.Map | null = null;
  private markers: L.Marker[] = [];

  constructor() {
    effect(() => {
      if (this.map) this.renderMarkers(this.map, this.waypoints());
    });
  }

  protected onMapReady(map: L.Map): void {
    this.map = map;
    this.renderMarkers(map, this.waypoints());
  }

  private renderMarkers(map: L.Map, waypoints: Waypoint[]): void {
    this.markers.forEach((marker) => marker.removeFrom(map));
    this.markers = [];

    const visibleWaypoints = waypoints.filter((waypoint) => this.hasCoordinates(waypoint));
    visibleWaypoints.forEach((waypoint) => {
      const coordinates = this.coordinatesOf(waypoint);
      const marker = L.marker(coordinates).addTo(map);
      marker.bindPopup(this.popupContent(waypoint));
      marker.on('popupopen', () => this.bindPopupActions(marker, waypoint));
      this.markers.push(marker);
    });

    if (visibleWaypoints.length === 1) {
      map.setView(this.coordinatesOf(visibleWaypoints[0]), 15);
    } else if (visibleWaypoints.length > 1) {
      map.fitBounds(L.latLngBounds(visibleWaypoints.map((waypoint) => this.coordinatesOf(waypoint))), {
        padding: [32, 32],
        maxZoom: 15,
      });
    }
  }

  private coordinatesOf(waypoint: Waypoint): L.LatLngExpression {
    return [
      waypoint.location.coordinates[GEOJSON_LAT_INDEX],
      waypoint.location.coordinates[GEOJSON_LNG_INDEX],
    ];
  }

  private hasCoordinates(waypoint: Waypoint): boolean {
    const coordinates = waypoint.location?.coordinates;
    return coordinates?.length >= 2 && coordinates.every(Number.isFinite);
  }

  private popupContent(waypoint: Waypoint): string {
    const address = waypoint.address
      ? `<div style="color:#64748b;margin-top:4px">${this.escapeHtml(waypoint.address)}</div>`
      : '';
    const contact = waypoint.contactName
      ? `<div style="color:#64748b;margin-top:4px">${this.escapeHtml(waypoint.contactName)}</div>`
      : '';
    return `<div style="min-width:190px"><strong>${this.escapeHtml(waypoint.name)}</strong>${contact}${address}<div style="display:flex;gap:5px;margin-top:10px"><button data-action="edit">Editar</button><button data-action="history">Historial</button><button data-action="remove">Eliminar</button></div></div>`;
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>'"]/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;',
      };
      return entities[character];
    });
  }

  private bindPopupActions(marker: L.Marker, waypoint: Waypoint): void {
    const popup = marker.getPopup();
    const element = popup?.getElement();
    element?.querySelector('[data-action="edit"]')?.addEventListener('click', () => this.edit.emit(waypoint));
    element?.querySelector('[data-action="history"]')?.addEventListener('click', () => this.history.emit(waypoint));
    element?.querySelector('[data-action="remove"]')?.addEventListener('click', () => this.remove.emit(waypoint));
  }
}
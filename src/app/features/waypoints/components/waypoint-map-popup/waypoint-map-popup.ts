import { Component, input, effect } from '@angular/core';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import {
  MapMarkerHandle,
  MapProvider,
} from '../../../../shared/components/maps/map-provider/map-provider';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-waypoint-map-popup',
  imports: [CommonModule, MapContainer],
  templateUrl: './waypoint-map-popup.html',
})
export class WaypointMapPopup {
  readonly waypoint = input.required<any>();

  private map: MapProvider | null = null;
  private marker: MapMarkerHandle | null = null;

  constructor() {
    effect(() => {
      const waypoint = this.waypoint();

      if (!this.map || !waypoint) return;

      this.marker?.remove();

      const [lng, lat] = waypoint.location.coordinates;
      const position = { lat, lng };

      this.marker = this.map.addMarker(position);
      this.marker.attachPopup({
        html: `<b>${waypoint.name}</b>${waypoint.address ? '<br>' + waypoint.address : ''}`,
      });
      this.marker.showPopup();

      this.map.moveTo(position, { zoom: 15 });
    });
  }

  onMapReady(map: MapProvider) {
    this.map = map;
  }
}

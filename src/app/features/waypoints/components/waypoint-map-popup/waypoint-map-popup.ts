import { Component, input, effect } from '@angular/core';
import * as L from 'leaflet';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import { CommonModule } from '@angular/common';
import { Waypoint } from '../../../../models/waypoint/waypoint.model';

@Component({
  selector: 'app-waypoint-map-popup',
  imports: [CommonModule, MapContainer],
  templateUrl: './waypoint-map-popup.html',
})
export class WaypointMapPopup {
  readonly waypoint = input.required<any>();

  private map: L.Map | null = null;
  private marker: L.Marker | null = null;

  constructor() {
    effect(() => {
      const waypoint = this.waypoint();
      console.log(waypoint);

      if (!this.map || !waypoint) return;

      if (this.marker) {
        this.marker.remove();
      }

      const [lng, lat] = waypoint.location.coordinates;

      this.marker = L.marker([lat, lng]).addTo(this.map);

      this.marker.bindPopup(`<b>${waypoint.name}</b>${waypoint.address ? '<br>' + waypoint.address : ''}`).openPopup();
      this.map.setView([lat, lng], 15);
    });
  }

  onMapReady(map: L.Map) {
    this.map = map;
  }
}

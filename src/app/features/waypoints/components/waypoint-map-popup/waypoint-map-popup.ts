import {
  Component,
  input,
  inject,
  effect,
} from '@angular/core';
import * as L from 'leaflet';
import { LucideAngularModule, FileIcon } from 'lucide-angular';
import { Waypoint } from '../../../../models/waypoint/waypoint.model';
import { RouterLink } from '@angular/router';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-waypoint-map-popup',
  templateUrl: './waypoint-map-popup.html',
  imports: [LucideAngularModule, RouterLink, MapContainer, CommonModule],
  styles: [
    `
      :host {
        display: block;
        font-family: inherit;
      }
    `,
  ],
})
export class WaypointMapPopup {
  waypoint = input.required<Waypoint>();
  
  private map: L.Map | null = null;
  
  constructor() {
    effect(() => {
      const wp = this.waypoint();
      if (wp && this.map) {
        const marker = L.marker([wp.location.coordinates[1], wp.location.coordinates[0]]).addTo(this.map);
        marker.bindPopup(`<b>${wp.name}</b><br>${wp.address}`).openPopup();
        this.map.setView([wp.location.coordinates[1], wp.location.coordinates[0]], 15);
      }
    });
    console.log('estmaos en wl popup');
  }

  protected onMapReady(map: L.Map) {
    this.map = map;
  }
}

import { Component, inject } from '@angular/core';
import { WaypointCard } from '../../components/waypoint-card/waypoint-card.js';
import { WaypointService } from '../../services/waypoints.service.js';
import { rxResource } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-waypoint-list',
  imports: [WaypointCard],
  templateUrl: './waypoint-list.html',
})
export class WaypointList {
  waypointsService = inject(WaypointService);
  waypointsResource = rxResource({
    params: () => ({}),
    stream: ({ params }) => {
      return this.waypointsService.getAll();
    },
  });
}

import { Component, input } from '@angular/core';
import { Waypoints } from '../../../../models/waypoint.model';

@Component({
  selector: 'waypoint-card',
  imports: [],
  templateUrl: './waypoint-card.html',
})
export class WaypointCard { 

  waypoint = input.required<Waypoints>();
}

import { Component, input, output } from '@angular/core';
import { Waypoint } from '../../../../models/waypoint/waypoint.model';

@Component({
  selector: 'waypoint-card',
  imports: [],
  templateUrl: './waypoint-card.html',
})
export class WaypointCard {
  waypoint = input.required<Waypoint>();
  protected editWaypoint = output<string>();
}

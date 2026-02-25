import { Component, DestroyRef, inject, signal } from '@angular/core';
import { WaypointService } from '../../services/waypoints.service';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { WaypointMapPopup } from '../../components/waypoint-map-popup/waypoint-map-popup';
// import Waypoint from './waypoint';
import { Waypoint } from '../../../../models/waypoint/waypoint.model';

@Component({
  selector: 'app-search-waypoint',
  imports: [WaypointMapPopup],
  templateUrl: './search-waypoint.html',
  styles: `
    :host {
      display: block;
    }
  `,
})
export default class SearchWaypoint {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly waypointsService = inject(WaypointService);
  private readonly destroyRef = inject(DestroyRef);

  protected waypointsResource = rxResource({
    stream: () => this.waypointsService.getAll(),
  });

  selectedWaypoint = signal<Waypoint | null>(null);
  locate(waypoint: Waypoint) {
    this.selectedWaypoint.set(waypoint);
    this.navigateTo(waypoint.id);
  }

  closeMap() {
    this.selectedWaypoint.set(null);
  }
  protected navigateTo(id: string = '0') {
    this.router.navigate(['..', id], { relativeTo: this.route });
  }

  protected delete(waypointId: string) {
    this.waypointsService
      .delete(waypointId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.waypointsResource.reload());
  }

}

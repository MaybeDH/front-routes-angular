import { Component, DestroyRef, inject } from '@angular/core';
import { WaypointService } from '../../services/waypoints.service';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-search-waypoint',
  imports: [],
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

  protected navigateTo(id: string = '0') {
    this.router.navigate(['..', 'waypoint', id], { relativeTo: this.route });
  }

  protected delete(waypointId: string) {
    this.waypointsService
      .delete(waypointId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.waypointsResource.reload());
  }
}

import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { WaypointService } from '../../services/waypoints.service';
import { rxResource } from '@angular/core/rxjs-interop';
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
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchWaypoint {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly waypointsService = inject(WaypointService);

  public waypointsResource = rxResource({
    params: () => ({}),
    stream: ({ params }) => {
      return this.waypointsService.getAll();
    },
  });

  public navigateTo(id: string = '0') {
    this.router.navigate(['..', 'waypoint', id], { relativeTo: this.route });
  }

  protected delete(waypointId: string) {
    this.waypointsService.delete(waypointId).subscribe(() => {
      this.waypointsResource.reload();
    });
  }
}

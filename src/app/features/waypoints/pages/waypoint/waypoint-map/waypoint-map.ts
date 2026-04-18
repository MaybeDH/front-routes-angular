import { Component, DestroyRef, inject, input } from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { WaypointService } from '../../../services/waypoints.service';
import {
  VisitFrequency,
  VisitFrequencyLabel,
} from '../../../../../models/enums/visit-frequency.enum';
import { WaypointMapPopup } from '../../../components/waypoint-map-popup/waypoint-map-popup';

@Component({
  selector: 'app-waypoint-map',
  imports: [WaypointMapPopup],
  templateUrl: './waypoint-map.html',
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto sm:px-rt-lg lg:px-rt-xl pt-rt-md',
  },
})
export default class WaypointMap {
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly visitFrequencyLabelsList = Object.values(VisitFrequency).map((value) => ({
    value,
    label: VisitFrequencyLabel[value],
  }));

  protected readonly VisitFrequencyLabel = VisitFrequencyLabel;

  readonly waypointId = input.required<string>();

  public goToEdit() {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  protected waypoint = rxResource({
    params: () => ({ id: this.waypointId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.waypointService.getById(params.id).pipe(
        map((result) => result.data),
        catchError(() => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });

  protected goBack() {
    this.router.navigate(['/waypoint/search-waypoint'], { relativeTo: this.route });
  }
}

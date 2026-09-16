import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../../core/offline/offline-disabled.directive';
import { catchError, map, of, tap } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { WaypointService } from '../../../services/waypoints.service';
import {
  VisitFrequency,
  VisitFrequencyLabel,
} from '../../../../../models/enums/visit-frequency.enum';
import { WaypointMapPopup } from '../../../components/waypoint-map-popup/waypoint-map-popup';
import { AlertTriangle, ArrowLeft, CalendarClock, MapPin, NotebookPen, Pencil, Phone, User, Map, LucideAngularModule, Clock } from 'lucide-angular';
import { RtButton } from '../../../../../shared/components/rt-button/rt-button';
import { DecimalPipe } from '@angular/common';
import { RtSkeleton } from "../../../../../shared/components/rt-skeleton/rt-skeleton";

@Component({
  selector: 'app-waypoint-map',
  imports: [OfflineDisabled, WaypointMapPopup, LucideAngularModule, RtButton, DecimalPipe, RtSkeleton],
  templateUrl: './waypoint-map.html',
  host: {
  class: 'block lg:flex lg:flex-row lg:flex-1 lg:min-h-0 overflow-y-auto lg:overflow-hidden',
},
})
export default class WaypointMap {
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // #region Icons
protected readonly ArrowLeft = ArrowLeft;
protected readonly AlertTriangle = AlertTriangle;
protected readonly Pencil = Pencil;
protected readonly MapPin = MapPin;
protected readonly Map = Map;
protected readonly CalendarClock = CalendarClock;
protected readonly NotebookPen = NotebookPen;
protected readonly User = User;
protected readonly Phone = Phone;
// #endregion

  protected readonly visitFrequencyLabelsList = Object.values(VisitFrequency).map((value) => ({
    value,
    label: VisitFrequencyLabel[value],
  }));

  protected readonly VisitFrequencyLabel = VisitFrequencyLabel;

  readonly waypointId = input.required<string>();
  readonly Clock = Clock;

  /** Lo mostrado salio del cache local: los datos pueden estar desactualizados. */
  protected readonly loadedFromCache = signal(false);

  public goToEdit() {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  protected waypoint = rxResource({
    params: () => ({ id: this.waypointId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.waypointService.getByIdOffline(params.id, (usedCache) =>
        this.loadedFromCache.set(usedCache),
      ).pipe(
       tap({
        next: (waypoint)=>{
          if(!waypoint){
            this.router.navigate(['/waypoint/search-waypoint']);
          }
        }
       })
      );
    },
  });

  protected goBack() {
    this.router.navigate(['/waypoint/search-waypoint'], { relativeTo: this.route });
  }
}

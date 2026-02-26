import { Component, DestroyRef, inject, signal } from '@angular/core';
import { WaypointService } from '../../services/waypoints.service';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { WaypointMapPopup } from '../../components/waypoint-map-popup/waypoint-map-popup';
import { Waypoint } from '../../../../models/waypoint/waypoint.model';
import {
  LucideAngularModule,
  Plus,
  Search,
  CircleAlert,
  SquarePen,
  Trash2,
  MapPin,
  Phone,
  Globe,
} from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';

@Component({
  selector: 'app-search-waypoint',
  imports: [WaypointMapPopup, LucideAngularModule, RtButton, RtCard, RtSkeleton],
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

  // Lucide icons
  protected readonly Plus = Plus;
  protected readonly Search = Search;
  protected readonly CircleAlert = CircleAlert;
  protected readonly SquarePen = SquarePen;
  protected readonly Trash2 = Trash2;
  protected readonly MapPin = MapPin;
  protected readonly Phone = Phone;
  protected readonly Globe = Globe;

  protected waypointsResource = rxResource({
    stream: () => this.waypointsService.getAll(),
  });

  selectedWaypoint = signal<Waypoint | null>(null);
  locate(waypoint: Waypoint) {
    this.selectedWaypoint.set(waypoint);
    this.router.navigate(['..', waypoint.id, 'map'], { relativeTo: this.route });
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

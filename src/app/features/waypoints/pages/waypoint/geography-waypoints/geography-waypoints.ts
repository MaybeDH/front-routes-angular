import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { CircleAlert, LucideAngularModule, Map, Plus, Search } from 'lucide-angular';
import { Waypoint } from '../../../../../models/waypoint/waypoint.model';
import { WaypointService } from '../../../services/waypoints.service';
import { RtButton } from '../../../../../shared/components/rt-button/rt-button';
import { RtSkeleton } from '../../../../../shared/components/rt-skeleton/rt-skeleton';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { DialogVariant } from '../../../../../shared/dialog/dialog.models';
import { ToastService } from '../../../../../core/services/toast.service';
import { WaypointGeographyMap } from '../../../components/waypoint-geography-map/waypoint-geography-map';
import { debounceTime, distinctUntilChanged } from 'rxjs';

@Component({
  selector: 'app-geography-waypoints',
  imports: [LucideAngularModule, RtButton, RtSkeleton, WaypointGeographyMap],
  templateUrl: './geography-waypoints.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-hidden' },
})
export default class GeographyWaypoints {
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialogService = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly Map = Map;
  protected readonly Plus = Plus;
  protected readonly Search = Search;
  protected readonly CircleAlert = CircleAlert;
  protected readonly searchTerm = signal('');

  private readonly debouncedTerm = toSignal(
    toObservable(this.searchTerm).pipe(
      debounceTime(300),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  protected readonly waypointsResource = rxResource({
    params: () => ({ search: this.debouncedTerm() }),
    stream: ({ params }) =>
      this.waypointService.filter({
        search: params.search || undefined,
        page: 1,
        limit: 1000,
      }),
  });

  protected readonly filteredWaypoints = computed(() => {
    return this.waypointsResource.value()?.items ?? [];
  });

  protected onSearchInput(value: string): void {
    this.searchTerm.set(value);
  }

  protected navigateTo(id = '0'): void {
    this.router.navigate(['..', id], { relativeTo: this.route });
  }

  protected viewHistory(waypoint: Waypoint): void {
    this.router.navigate(['..', waypoint.id, 'history'], { relativeTo: this.route });
  }

  protected onDelete(waypoint: Waypoint): void {
    this.dialogService
      .confirm({
        title: 'Eliminar elemento',
        message: '¿Estás seguro de que quieres eliminar este elemento?',
        variant: DialogVariant.Danger,
        confirmText: 'Eliminar',
      })
      .onClose((confirmed) => {
        if (!confirmed) return;
        this.waypointService
          .delete(waypoint.id)
          .subscribe(() => {
            this.toast.success('Cliente eliminado', 'El cliente fue eliminado correctamente.');
            this.waypointsResource.reload();
          });
      });
  }
}

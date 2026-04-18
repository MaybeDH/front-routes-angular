import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DIALOG_DATA } from '../../../../../../../shared/dialog/dialog.tokens';
import { DialogRef } from '../../../../../../../shared/dialog/dialog-ref';
import { rxResource } from '@angular/core/rxjs-interop';
import { concatMap, from, last, map } from 'rxjs';
import { RouteService } from '../../../../../services/route.service';
import { AvailableWaypoint } from '../../../../../models/dtos/available-waypoint.model';
import { LucideAngularModule, MapPinPlusInsideIcon, User, XIcon } from 'lucide-angular';
import { AddStopsDialogData } from './interfaces/add-stops-dialog-data.interface';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../../../../shared/components/rt-input/rt-input';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import { RouteTemplateService } from '../../../../../services/route-template.service';

@Component({
  selector: 'add-stops-dialog',
  imports: [LucideAngularModule, FormsModule, RtButton, RtInput, RtBadge, RtSkeleton],
  templateUrl: './add-stops-dialog.html',
  styleUrl: './add-stops-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddStopsDialog {
  readonly data = inject<AddStopsDialogData>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  private readonly routeTemplateService = inject(RouteTemplateService);

  readonly MapPinPlusInsideIcon = MapPinPlusInsideIcon;
  readonly XIcon = XIcon;

  protected readonly selected = signal<AvailableWaypoint[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly saving = signal(false);

  protected availableWaypoints = rxResource({
    params: () => ({ routeId: this.data.routeId }),
    stream: ({ params }) => {
      return this.routeTemplateService
        .findAvailableWaypoints(params.routeId)
        .pipe(map((resp) => resp.data));
    },
  });

  protected readonly filteredWaypoints = computed(() => {
    const all = this.availableWaypoints.value() ?? [];
    const selectedIds = new Set(this.selected().map((wp) => wp.id));
    const query = this.searchQuery().toLowerCase().trim();
    return all
      .filter((wp) => !selectedIds.has(wp.id))
      .filter(
        (wp) =>
          !query ||
          wp.name.toLowerCase().includes(query) ||
          wp.address.toLowerCase().includes(query),
      );
  });

  protected selectWaypoint(waypoint: AvailableWaypoint) {
    this.selected.update((prev) => [...prev, waypoint]);
  }

  protected removeWaypoint(waypointId: string) {
    this.selected.update((prev) => prev.filter((wp) => wp.id !== waypointId));
  }

  protected save() {
    const waypoints = this.selected();
    if (waypoints.length === 0) {
      this.dialogRef.close(false);
      return;
    }

    this.saving.set(true);

    this.routeTemplateService
      .addRouteTemplateStops(
        this.data.routeId,
        waypoints.map((wp) => wp.id),
      )
      .subscribe({
        next: () => this.dialogRef.close(true),
        error: () => this.saving.set(false),
      });
  }
}

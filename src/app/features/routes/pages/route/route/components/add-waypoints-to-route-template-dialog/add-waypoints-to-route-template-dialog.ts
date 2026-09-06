import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../../../../core/offline/offline-disabled.directive';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, MapPinPlusInsideIcon, Search, XIcon } from 'lucide-angular';
import { map } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';

import { DialogRef } from '../../../../../../../shared/dialog/dialog-ref';
import { DIALOG_DATA } from '../../../../../../../shared/dialog/dialog.tokens';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import { AvailableWaypoint } from '../../../../../models/dtos/available-waypoint.model';
import { RouteTemplateService } from '../../../../../services/route-template.service';
import { AddWaypointsToRouteTemplateDialogData } from './interfaces/add-stops-dialog-data.interface';

@Component({
  selector: 'add-waypoints-to-route-template-dialog',
  imports: [OfflineDisabled, LucideAngularModule, FormsModule, RtButton, RtBadge, RtSkeleton],
  templateUrl: './add-waypoints-to-route-template-dialog.html',
  styleUrl: './add-waypoints-to-route-template-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddWaypointsToRouteTemplateDialog {
  readonly data = inject<AddWaypointsToRouteTemplateDialogData>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<string[]>>(DialogRef);

  private readonly routeTemplateService = inject(RouteTemplateService);

  readonly MapPinPlusInsideIcon = MapPinPlusInsideIcon;
  readonly XIcon = XIcon;
  readonly Search = Search;

  protected readonly selected = signal<AvailableWaypoint[]>(
    (this.data.preselected ?? []) as AvailableWaypoint[],
  );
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
    const query = this.normalizeSearchText(this.searchQuery());
    return all
      .filter((wp) => !selectedIds.has(wp.id))
      .filter(
        (wp) =>
          !query ||
          [wp.name, wp.address, wp.contactName, wp.zone].some((value) =>
            this.normalizeSearchText(value).includes(query),
          ),
      );
  });

  protected onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  private normalizeSearchText(value: string | null | undefined): string {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  protected selectWaypoint(waypoint: AvailableWaypoint) {
    this.selected.update((prev) => [...prev, waypoint]);
  }

  protected removeWaypoint(waypointId: string) {
    this.selected.update((prev) => prev.filter((wp) => wp.id !== waypointId));
  }

  protected save() {
    const waypoints = this.selected();
    if (waypoints.length === 0) {
      this.dialogRef.close([]);
      return;
    }

    this.saving.set(true);

    this.dialogRef.close(waypoints.map((wp) => wp.id));
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  DestroyRef,
} from '@angular/core';
import { OfflineDisabled } from '../../../../../../../core/offline/offline-disabled.directive';
import { FormsModule } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AvailableWaypoint } from '../../../../../models/dtos/available-waypoint.model';
import { LucideAngularModule, MapPinPlusInsideIcon, XIcon } from 'lucide-angular';
import { AddStopsDialogData } from './interfaces/add-stops-dialog-data.interface';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../../../../shared/components/rt-input/rt-input';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import { RouteTemplateService } from '../../../../../services/route-template.service';
import { DialogStackService, OVERLAY_DATA, OverlayRef } from '../../../../../../../shared/overlay';
import { CreateWaypointDialog } from '../create-waypoint-dialog/create-waypoint-dialog';

@Component({
  selector: 'add-stops-dialog',
  imports: [OfflineDisabled, LucideAngularModule, FormsModule, RtButton, RtInput, RtBadge, RtSkeleton],
  templateUrl: './add-stops-dialog.html',
  styleUrl: './add-stops-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddStopsDialog {
  readonly data = inject<AddStopsDialogData>(OVERLAY_DATA);
  readonly overlayRef = inject<OverlayRef<boolean>>(OverlayRef);

  private readonly routeTemplateService = inject(RouteTemplateService);
  private readonly dialogStackService = inject(DialogStackService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly MapPinPlusInsideIcon = MapPinPlusInsideIcon;
  protected readonly XIcon = XIcon;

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

  /** Filtrar paradas disponibles por búsqueda y excluir seleccionadas */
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

  private normalizeSearchText(value: string | null | undefined): string {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  protected selectWaypoint(waypoint: AvailableWaypoint): void {
    this.selected.update((prev) => [...prev, waypoint]);
  }

  protected removeWaypoint(waypointId: string): void {
    this.selected.update((prev) => prev.filter((wp) => wp.id !== waypointId));
  }

  /** Abrir diálogo para crear nueva parada */
  protected openCreateWaypointDialog(): void {
    this.dialogStackService
      .open<void, boolean>(CreateWaypointDialog, {
        title: 'Crear nueva parada',
        size: 'md',
      })
      .onClose((hasChanges) => {
        if (hasChanges) {
          this.availableWaypoints.reload();
        }
      });
  }

  /** Guardar paradas seleccionadas en el template de ruta */
  protected save(): void {
    const waypoints = this.selected();
    if (waypoints.length === 0) {
      this.overlayRef.close(false);
      return;
    }

    this.saving.set(true);

    this.routeTemplateService
      .addRouteTemplateStops(
        this.data.routeId,
        waypoints.map((wp) => wp.id),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.overlayRef.close(true);
        },
        error: (error) => {
          console.error('Error al agregar paradas:', error);
          this.saving.set(false);
        },
      });
  }
}

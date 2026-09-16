import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../core/offline/offline-disabled.directive';
import { WaypointService } from '../../services/waypoints.service';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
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
  History,
  Repeat,
  Clock,
  MapPinned,
} from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { RtPaginator } from '../../../../shared/components/rt-paginator/rt-paginator';
import { PageChangeEvent } from '../../../../shared/components/rt-paginator/interfaces/page-change-event.interface';
import { debounceTime, distinctUntilChanged, tap } from 'rxjs';
import { DialogService } from '../../../../shared/dialog/dialog.service';
import { DialogVariant } from '../../../../shared/dialog/dialog.models';
import { ToastService } from '../../../../core/services/toast.service';

const FREQUENCY_LABEL: Record<string, string> = {
  daily: 'Diaria',
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
};

@Component({
  selector: 'app-search-waypoint',
  imports: [OfflineDisabled, WaypointMapPopup, LucideAngularModule, RtButton, RtCard, RtSkeleton, RtPaginator],
  templateUrl: './search-waypoint.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class SearchWaypoint {
  readonly #dialogService = inject(DialogService);

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly waypointsService = inject(WaypointService);
  private readonly toast = inject(ToastService);

  private readonly destroyRef = inject(DestroyRef);

  // Lucide icons
  protected readonly Plus = Plus;
  protected readonly Search = Search;
  protected readonly CircleAlert = CircleAlert;
  protected readonly SquarePen = SquarePen;
  protected readonly Trash2 = Trash2;
  protected readonly MapPin = MapPin;
  protected readonly Phone = Phone;
  protected readonly MapPinned = MapPinned;
  protected readonly History = History;
  protected readonly Repeat = Repeat;
  protected readonly Clock = Clock;

  protected searchTerm = signal('');
  protected currentPage = signal(1);
  protected pageSize = signal(9);



  private readonly debouncedTerm = toSignal(
    toObservable(this.searchTerm).pipe(
      debounceTime(300),
      distinctUntilChanged(),
      tap(() => this.currentPage.set(1)),
    ),
    { initialValue: '' },
  );

  protected waypointsResource = rxResource({
    params: () => ({
      search: this.debouncedTerm(),
      page: this.currentPage(),
      limit: this.pageSize(),
    }),
    stream: ({ params }) =>
      this.waypointsService.filter({
        search: params.search || undefined,
        page: params.page,
        limit: params.limit,
      }),
  });

  protected readonly pagination = computed(() =>
    this.waypointsResource.hasValue() ? (this.waypointsResource.value() ?? null) : null,
  );

  selectedWaypoint = signal<Waypoint | null>(null);

  locate(waypoint: Waypoint) {
    this.selectedWaypoint.set(waypoint);
    this.router.navigate(['..', waypoint.id, 'map'], { relativeTo: this.route });
  }

  viewHistory(waypoint: Waypoint) {
    this.router.navigate(['..', waypoint.id, 'history'], { relativeTo: this.route });
  }

  closeMap() {
    this.selectedWaypoint.set(null);
  }

  protected navigateTo(id: string = '0') {
    this.router.navigate(['..', id], { relativeTo: this.route });
  }

  protected onSearchInput(value: string): void {
    this.searchTerm.set(value);
  }

  protected onPageChange(event: PageChangeEvent): void {
    this.currentPage.set(event.currentPage);
    this.pageSize.set(event.pageSize);
  }

  // ── helpers de presentación ─────────────────────────────────────────────────

  protected frequencyLabel(freq?: string | null): string {
    if (!freq) return '';
    return FREQUENCY_LABEL[freq] ?? freq;
  }

  /** "Hoy" / "Ayer" / "Hace N días" / "Hace N sem" / dd/mm/aaaa. */
  protected lastVisitLabel(iso?: string | null): string {
    if (!iso) return 'Sin visitas aún';
    const d = new Date(iso);
    const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
    if (days <= 0) return 'Hoy';
    if (days === 1) return 'Ayer';
    if (days < 7) return `Hace ${days} días`;
    if (days < 30) return `Hace ${Math.floor(days / 7)} sem`;
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  protected onDelete(waypointId: string): void {
    this.#dialogService
      .confirm({
        title: 'Eliminar elemento',
        message: '¿Estás seguro de que quieres eliminar este elemento?',
        variant: DialogVariant.Danger,
        confirmText: 'Eliminar',
      })
      .onClose((confirmed) => {
        if (confirmed) {
          this.waypointsService
            .delete(waypointId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
              this.toast.success('Cliente eliminado', 'El cliente fue eliminado correctamente.');
              this.waypointsResource.reload();
            });
        }
      });
  }
}

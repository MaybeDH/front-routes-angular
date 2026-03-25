import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { EMPTY, tap } from 'rxjs';
import { Route } from '../../../../models/route/route.model';
import {
  RouteStatus,
  RouteStatusBadge,
  RouteStatusLabel,
} from '../../../../models/route/route-status.enum';
import { RouteService } from '../../services/route.service';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';

import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  ListFilterPlus,
  LucideAngularModule,
  MapPin,
  Pencil,
  Plus,
} from 'lucide-angular';
import { RouteMap } from '../../components/route-map/route-map';
import { ActivatedRoute, Router } from '@angular/router';
import { DialogService } from '../../../../shared/dialog/dialog.service';
import { AddStopsDialogData } from './components/add-stops-dialog/interfaces/add-stops-dialog-data.interface';
import { AddStopsDialog } from './components/add-stops-dialog/add-stops-dialog';
// import { AddStopsDialog } from './components/dialog-add-stops/add-stops-dialog';
// import { AddStopsDialogData } from './components/dialog-add-stops/interfaces/add-stops-dialog-data.interface';

@Component({
  selector: 'app-search-route',
  imports: [RtButton, RtBadge, RtCard, RtSkeleton, LucideAngularModule, RouteMap],
  templateUrl: './search-route.html',
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto px-rt-md sm:px-rt-lg lg:px-rt-xl pt-rt-md',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchRoute {
  // ── Servicios ────────────────────────────────────────────────────────────

  private readonly routeService = inject(RouteService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly #dialogService = inject(DialogService);

  // ── Lucide icons ──────────────────────────────────────────────────────────

  protected readonly Plus = Plus;
  protected readonly ListFilterPlus = ListFilterPlus;
  protected readonly ChevronLeft = ChevronLeft;
  protected readonly ChevronRight = ChevronRight;
  protected readonly ChevronDown = ChevronDown;
  protected readonly ChevronUp = ChevronUp;
  protected readonly Pencil = Pencil;
  protected readonly ClipboardList = ClipboardList;
  protected readonly MapPin = MapPin;
  protected readonly RouteStatusLabel = RouteStatusLabel;
  protected readonly RouteStatusBadge = RouteStatusBadge;

  // ── ViewChild (signal-based, Angular 17+) ────────────────────────────────

  private readonly tabsContainer = viewChild<ElementRef<HTMLDivElement>>('tabsContainer');

  // ── Estado: selección ─────────────────────────────────────────────────────

  protected selectedRoute = signal<Route | null>(null);
  protected selectedStop = signal<any | null>(null);
  protected isCardCollapsed = signal(false);

  // ── Estado: búsqueda y filtros ────────────────────────────────────────────

  protected searchTerm = signal('');
  protected isFilterPanelOpen = signal(false);
  protected availableStatuses = signal<RouteStatus[]>(Object.values(RouteStatus));
  protected selectedStatuses = signal<RouteStatus[]>([]);

  protected hasActiveFilters = computed(() => this.selectedStatuses().length > 0);

  // ── Estado: carrusel ──────────────────────────────────────────────────────

  protected canScrollLeft = signal(false);
  protected canScrollRight = signal(false);

  // ── Data ──────────────────────────────────────────────────────────────────

  protected routesResource = rxResource({
    stream: () =>
      this.routeService.getAll().pipe(
        tap((res) => {
          if (res.data?.length) {
            this.selectedRoute.set(res.data[0]);
          }
        }),
      ),
  });
  protected routeDetailResource = rxResource({
    params: () => ({ id: this.selectedRoute()?.id }),
    stream: ({ params }) => {
      if (!params.id) return EMPTY;
      return this.routeService.getById(params.id);
    },
  });
  // ── Rutas filtradas (derivado reactivo) ───────────────────────────────────

  protected filteredRoutes = computed(() => {
    const routes: Route[] = this.routesResource.value()?.data ?? [];
    const term = this.searchTerm().toLowerCase();
    const statuses = this.selectedStatuses();

    return routes.filter((route) => {
      const matchesSearch = !term || route.name.toLowerCase().includes(term);
      const matchesStatus = statuses.length === 0 || statuses.includes(route.status);
      return matchesSearch && matchesStatus;
    });
  });

  // ── Búsqueda ──────────────────────────────────────────────────────────────

  protected onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  // ── Filtros ───────────────────────────────────────────────────────────────

  protected toggleFilterPanel(): void {
    this.isFilterPanelOpen.update((v) => !v);
  }

  protected toggleStatusFilter(status: RouteStatus): void {
    this.selectedStatuses.update((current) => {
      const exists = current.includes(status);
      return exists ? current.filter((s) => s !== status) : [...current, status];
    });
  }

  protected applyFilters(): void {
    this.isFilterPanelOpen.set(false);
  }

  protected clearFilters(): void {
    this.selectedStatuses.set([]);
    this.isFilterPanelOpen.set(false);
  }

  // ── Carrusel de tabs ──────────────────────────────────────────────────────

  protected scrollTabs(direction: 'left' | 'right'): void {
    const el = this.tabsContainer()?.nativeElement;
    if (!el) return;
    el.scrollBy({ left: direction === 'left' ? -200 : 200, behavior: 'smooth' });
  }

  protected updateScrollState(): void {
    const el = this.tabsContainer()?.nativeElement;
    if (!el) return;
    this.canScrollLeft.set(el.scrollLeft > 0);
    this.canScrollRight.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }

  // ── Selección ─────────────────────────────────────────────────────────────

  protected selectRoute(route: Route): void {
    this.selectedRoute.set(route);
    this.selectedStop.set(null);
  }

  protected selectStop(stop: any): void {
    this.selectedStop.set(stop);
    // TODO: comunicar al mapa → mapComponent.focusStop(stop)
  }

  protected toggleCard(): void {
    this.isCardCollapsed.update((v) => !v);
  }

  // ── Acciones del card ─────────────────────────────────────────────────────

  protected navigateTo(id: string = '0'): void {
    this.router.navigate(['..', id], { relativeTo: this.route });
  }

  protected editRoute(route: Route): void {
    // this.router.navigate(['/rutas', route.id, 'editar']);
    throw new Error('Method not implemented.');
  }

  protected assignRoute(route: Route): void {
    // this.dialog.open(AsignarRutaComponent, { data: route });
    throw new Error('Method not implemented.');
  }

  protected viewRouteDetail(route: Route): void {
    // this.router.navigate(['/rutas', route.id]);
    throw new Error('Method not implemented.');
  }

  protected addStop(route: Route): void {
    const ref = this.#dialogService.open<AddStopsDialogData, boolean>(AddStopsDialog, {
      data: { routeId: route.id },
    });

    ref.onClose((hasChanges) => {
      if (hasChanges) {
        this.routeDetailResource.reload();
      }
    });
  }
}

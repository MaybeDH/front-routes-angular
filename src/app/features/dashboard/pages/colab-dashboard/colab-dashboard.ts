import { Component, computed, inject, signal, effect } from '@angular/core';
import { Router } from '@angular/router';
import {
  LucideAngularModule,
  Play,
  RotateCw,
  Wifi,
  WifiOff,
  List,
  Map,
  ChevronRight,
  CircleCheck,
  AlertTriangle,
  RouteOff,
} from 'lucide-angular';
import { RouteMap } from '../../../routes/components/route-map/route-map';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { DashboarService } from '../../services/dashboard.service';
import { ToastService } from '../../../../core/services/toast.service';
import { VisitQueueService } from '../../../../core/services/visit-queue.service';
import { ConnectivityService } from '../../../../core/offline/connectivity.service';
import type { RouteStop as MapRouteStop } from '../../../../models/route/route.model';

// import { RouteStop as RouteStop } from '../../../../models/route/route.model';

@Component({
  selector: 'app-colab-dashboard',
  imports: [RtCard, RtButton, RtSkeleton, LucideAngularModule, RouteMap],
  templateUrl: './colab-dashboard.html',
})
export class ColabDashboard {
  private readonly router = inject(Router);

  readonly #dashboardService = inject(DashboarService);
  readonly #toast = inject(ToastService);
  readonly #visitQueue = inject(VisitQueueService);
  readonly #connectivity = inject(ConnectivityService);

  //#region Icons
  protected readonly Play = Play;
  protected readonly RotateCw = RotateCw;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly List = List;
  protected readonly Map = Map;
  protected readonly ChevronRight = ChevronRight;
  protected readonly CircleCheck = CircleCheck;
  protected readonly AlertTriangle = AlertTriangle;
  protected readonly RouteOff = RouteOff;

  //#endregion Icons

  // ── Ruta de hoy ───────────────────────────────────────────────────────────
  protected readonly routeResource = this.#dashboardService.routeTodayResource;
  protected readonly loadedFromCache = this.#dashboardService.routeTodayFromCache;
  protected readonly routeToday = computed(() =>
    this.routeResource.hasValue() ? (this.routeResource.value() ?? null) : null,
  );
  protected readonly progressPercent = computed(() => this.routeToday()?.progress.percentage ?? 0);
  protected readonly pendingStops = computed(
    () => this.routeToday()?.stops.filter((s) => s.status === 'pending') ?? [],
  );

  // ── UI state ──────────────────────────────────────────────────────────────
  collaboratorView = signal<'list' | 'map'>('list');
  isOnline = this.#connectivity.isOnline;
  pendingSync = this.#visitQueue.pendingCount;
  hasRoutesToday = computed(() => {
    const route = this.routeToday();
    return (
      !!route && typeof route.id === 'string' && route.id.length > 0 && Array.isArray(route.stops)
    );
  });

  // Stop seleccionado para foco en mapa
  protected readonly selectedStopId = signal<string | null>(null);

  // Adaptador: convierte stops de routeToday al formato que espera RouteMap
  protected readonly adaptedStops = computed<MapRouteStop[]>(() => {
    const route = this.routeToday();
    if (!route) return [];

    return route.stops.flatMap((s) => {
      const location = s.waypoint.location;
      const coordinates = location ? [location.lng, location.lat] : null;
      if (
        !Array.isArray(coordinates) ||
        coordinates.length < 2 ||
        !Number.isFinite(coordinates[0]) ||
        !Number.isFinite(coordinates[1]) ||
        coordinates[0] < -180 ||
        coordinates[0] > 180 ||
        coordinates[1] < -90 ||
        coordinates[1] > 90
      ) {
        return [];
      }

      return [
        {
          id: s.id,
          routeId: route.id,
          waypointId: s.waypoint.id,
          stopOrder: s.order,
          status:
            s.status === 'completed' || s.status === 'visited'
              ? 'visited'
              : s.status === 'skipped'
                ? 'skipped'
                : 'pending',
          estimatedArrival: s.estimatedArrival != null ? String(s.estimatedArrival) : null,
          distanceFromPrevious: null,
          arrivedAt: null,
          notes: s.notes ?? null,
          waypoint: {
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: null,
            updatedBy: null,
            id: s.waypoint.id,
            tenantId: '',
            name: s.waypoint.name,
            contactName: s.waypoint.contactName ?? '',
            contactPhone: s.waypoint.contactPhone ?? '',
            address: s.waypoint.address ?? '',
            zone: s.waypoint.zone ?? '',
            visitFrequency: (s.waypoint.visitFrequency ?? '') as any,
            status: 'active',
            notes: '',
            location: { type: 'Point', coordinates },
          },
        },
      ];
    });
  });

  // Set de IDs completados para RouteMap
  protected readonly completedStopIds = computed<ReadonlySet<string>>(
    () =>
      new Set(
        this.routeToday()
          ?.stops.filter((s) => s.status === 'completed')
          .map((s) => s.id) ?? [],
      ),
  );

  protected readonly isStartingRoute = signal(false);

  // ── Notificación de errores ──────────────────────────────────────────────
  readonly #errorNotified = signal(false);

  constructor() {
    effect(() => {
      const hasError = this.routeResource.error();
      if (hasError && !this.#errorNotified()) {
        this.#errorNotified.set(true);
        this.#toast.error('Error al cargar', 'No se pudieron obtener los datos del dashboard.');
      }
      if (!hasError) {
        this.#errorNotified.set(false);
      }
    });
  }

  // ── Acciones ──────────────────────────────────────────────────────────────

  onVisitStop(stopId: string): void {
    // Cambia a vista mapa y selecciona el stop para foco
    this.collaboratorView.set('map');
    this.selectedStopId.set(stopId);
  }

  onStartRoute(): void {
    const route = this.routeToday();
    if (!route || this.isStartingRoute()) return;

    if (route.status === 'in_progress') {
      this.router.navigate(['/route', route.id, 'execute']);
      return;
    }

    this.isStartingRoute.set(true);
    // Navegar recien cuando el arranque quedo guardado (en el servidor o en la
    // cola). Antes se navegaba siempre, en paralelo al request, asi que un
    // rechazo del servidor mandaba igual al colaborador a ejecutar una ruta
    // que nunca habia arrancado.
    this.#dashboardService.changeRouteStatus(route.id, 'in_progress').subscribe({
      next: () => {
        this.isStartingRoute.set(false);
        this.routeResource.reload();
        this.router.navigate(['/route', route.id, 'execute']);
      },
      error: () => {
        this.isStartingRoute.set(false);
        this.#toast.error('No se pudo iniciar la ruta', 'Intenta nuevamente.');
      },
    });
  }

  onReloadRoute() {
    this.routeResource.reload();
  }
}

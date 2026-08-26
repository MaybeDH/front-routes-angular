import { Component, computed, inject, signal, effect, DestroyRef } from '@angular/core';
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
  readonly #destroyRef = inject(DestroyRef);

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
  protected readonly routeToday = computed(() =>
    this.routeResource.hasValue() ? (this.routeResource.value() ?? null) : null,
  );
  protected readonly progressPercent = computed(() => this.routeToday()?.progress.percentage ?? 0);
  protected readonly pendingStops = computed(
    () => this.routeToday()?.stops.filter((s) => s.status === 'pending') ?? [],
  );

  // ── UI state ──────────────────────────────────────────────────────────────
  collaboratorView = signal<'list' | 'map'>('list');
  isOnline = signal(navigator.onLine);
  pendingSync = signal(0);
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

    return route.stops.map((s) => ({
      id: s.id,
      routeId: route.id,
      waypointId: s.waypoint.id,
      stopOrder: s.stopOrder,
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
        visitFrequency: 'weekly' as any,
        status: 'active',
        notes: '',
        location: {
          type: 'Point',
          coordinates: s.waypoint.location
            ? [s.waypoint.location.coordinates[0], s.waypoint.location.coordinates[1]]
            : [0, 0],
        },
      },
    }));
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

    // Listeners de red con cleanup automático vía DestroyRef
    const onOnline = () => {
      this.isOnline.set(true);
      this.#refreshPendingCount();
    };
    const onOffline = () => {
      this.isOnline.set(false);
      this.#refreshPendingCount();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    this.#destroyRef.onDestroy(() => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    });

    // Carga inicial del contador
    this.#refreshPendingCount();
  }

  #refreshPendingCount(): void {
    this.#visitQueue
      .getPending()
      .then((items) => this.pendingSync.set(items.length))
      .catch(() => {}); // cola aún no inicializada al arrancar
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

    if (route.status !== 'in_progress') {
      this.isStartingRoute.set(true);
      this.#dashboardService.changeRouteStatus(route.id, 'in_progress').subscribe({
        next: () => {
          this.isStartingRoute.set(false);
          this.routeResource.reload();
        },
      });
    }

    this.router.navigate(['/route', route.id, 'execute']);
  }

  onReloadRoute() {
    this.routeResource.reload();
  }
}

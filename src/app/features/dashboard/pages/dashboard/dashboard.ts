import { Component, signal, computed, inject, effect, DestroyRef } from '@angular/core';
import {
  LucideAngularModule,
  LayoutDashboard,
  MapPin,
  List,
  Map,
  Play,
  RotateCw,
  CheckCircle,
  Clock,
  AlertTriangle,
  Users,
  TrendingUp,
  Wifi,
  WifiOff,
  ChevronRight,
  Circle,
  CircleCheck,
  Route,
} from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { DashboarService } from '../../services/dashboard.service';
import { ActivityFeedItem } from '../../../reports/models/response/activity-feed';
import { RtAvatar } from '../../../../shared/components/rt-avatar/rt-avatar';
import { FeedMap } from '../../components/feed-map/feed-map';

import { RouteMap } from '../../../routes/components/route-map/route-map';
import { RouteStop as RouteMapStop } from '../../../../models/route/route.model';
import { ToastService } from '../../../../core/services/toast.service';
import { CollaboratorLive } from '../../../routes/models/route-execution/dtos/request/collaborators-live';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { AuthStore } from '../../../../store/auth.store';
import { HasRoleDirective } from '../../../../shared/directives/has-role.directive';
import { VisitQueueService } from '../../../../core/services/visit-queue.service';

@Component({
  selector: 'app-dashboard',
  imports: [
    RtCard,
    RtButton,
    RtBadge,
    LucideAngularModule,
    RtAvatar,
    FeedMap,
    RouteMap,
    RtSkeleton,
    HasRoleDirective,
  ],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly authStore = inject(AuthStore);

  /** Solo los admins (o superadmin) ven los tabs y la vista de administrador. */
  protected readonly isAdmin = this.authStore.isAdmin;

  //#region Icons
  protected readonly LayoutDashboard = LayoutDashboard;
  protected readonly MapPin = MapPin;
  protected readonly List = List;
  protected readonly Map = Map;
  protected readonly Play = Play;
  protected readonly RotateCw = RotateCw;
  protected readonly CheckCircle = CheckCircle;
  protected readonly Clock = Clock;
  protected readonly AlertTriangle = AlertTriangle;
  protected readonly Users = Users;
  protected readonly TrendingUp = TrendingUp;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly ChevronRight = ChevronRight;
  protected readonly Circle = Circle;
  protected readonly CircleCheck = CircleCheck;
  //#endregion Icons
  // #region Services
  readonly #dashboardService = inject(DashboarService);
  readonly #toast = inject(ToastService);
  readonly #visitQueue = inject(VisitQueueService);
  readonly #destroyRef = inject(DestroyRef);

  // #endregion Services

  // ── Colaborador ───────────────────────────────────────────────────────────
  protected readonly routeResource = this.#dashboardService.routeTodayResource;
  protected readonly routeToday = computed(() =>
    this.routeResource.hasValue() ? (this.routeResource.value() ?? null) : null,
  );
  protected readonly progressPercent = computed(() => this.routeToday()?.progress.percentage ?? 0);
  protected readonly pendingStops = computed(
    () => this.routeToday()?.stops.filter((s) => s.status === 'pending') ?? [],
  );

  // ── Admin: KPIs ───────────────────────────────────────────────────────────
  protected readonly summaryResource = this.#dashboardService.dashboardSummaryResource;
  // protected readonly summaryLoading = computed(() => this.summaryResource.isLoading());
  // protected readonly summaryError = computed(() => this.summaryResource.error());

  protected readonly activeRoutes = computed(
    () => this.summaryResource.value()?.activeRoutes ?? null,
  );
  protected readonly effectivenessPercent = computed(
    () => this.summaryResource.value()?.effectiveness ?? null,
  );
  protected readonly criticalAlerts = computed(
    () => this.summaryResource.value()?.alerts.outOfRadius ?? null,
  );
  protected readonly totalCollaborators = computed(
    () => this.summaryResource.value()?.collaborators.activeToday ?? null,
  );

  // ── Admin: Mapa ───────────────────────────────────────────────────────────
  protected readonly collaboratorsLiveResource = this.#dashboardService.collaboratorsLiveResource;
  protected readonly collaboratorsList = computed<CollaboratorLive[]>(() =>
    this.collaboratorsLiveResource.hasValue() ? (this.collaboratorsLiveResource.value() ?? []) : [],
  );
  protected readonly collaboratorsLoading = computed(() =>
    this.collaboratorsLiveResource.isLoading(),
  );
  protected readonly collaboratorsError = computed(() => !!this.collaboratorsLiveResource.error());
  protected readonly mapEmpty = computed(() => {
    if (this.collaboratorsLoading() || this.collaboratorsError()) return false;
    const list = this.collaboratorsList();
    // Vacío si no hay colaboradores, O si ninguno tiene coordenadas
    return list.length === 0 || list.every((c) => c.lastLat === null);
  });
  protected readonly mapStatusMessage = computed(() => {
    const list = this.collaboratorsList();
    if (list.length === 0) return 'Sin colaboradores activos ahora';
    if (list.every((c) => c.lastLat === null))
      return 'Colaboradores activos sin ubicación registrada';
    return null;
  });

  protected readonly mapRefreshing = signal(false);

  protected onRefreshMap(): void {
    this.mapRefreshing.set(true);
    this.#dashboardService.collaboratorsLiveResource.reload();
    setTimeout(() => this.mapRefreshing.set(false), 1000);
  }
  readonly #errorNotified = signal(false);
  constructor() {
    effect(() => {
      const hasError =
        this.summaryResource.error() ||
        this.collaboratorsLiveResource.error() ||
        this.activityFeedResource.error() ||
        this.routeResource.error();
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
  // ── Admin: Feed ───────────────────────────────────────────────────────────
  protected readonly activityFeedResource = this.#dashboardService.activityFeedResource;
  protected readonly feedList = computed(() => this.activityFeedResource.value() ?? []);
  // protected readonly feedLoading = computed(() => this.activityFeedResource.isLoading());
  // protected readonly feedError = computed(() => !!this.activityFeedResource.error());

  // ── UI state ──────────────────────────────────────────────────────────────
  // Admin arranca en su vista; el colaborador solo tiene su propia vista.
  activeTab = signal<'collaborator' | 'admin'>(this.isAdmin() ? 'admin' : 'collaborator');
  collaboratorView = signal<'list' | 'map'>('list');
  isOnline = signal(navigator.onLine);
  pendingSync = signal(0);

  // ── Helpers ───────────────────────────────────────────────────────────────
  protected timeAgo(occurredAt: string): string {
    const diff = Math.floor((Date.now() - new Date(occurredAt).getTime()) / 60000);
    if (diff < 1) return 'Ahora';
    if (diff < 60) return `Hace ${diff} min`;
    return `Hace ${Math.floor(diff / 60)}h`;
  }

  protected actionLabel(type: ActivityFeedItem['type']): string {
    const labels: Record<ActivityFeedItem['type'], string> = {
      visit_registered: 'Registró visita',
      visit_out_of_radius: 'Fuera de radio',
      route_started: 'Inició ruta',
      route_completed: 'Completó ruta',
    };
    return labels[type];
  }
  // Stop seleccionado para foco en mapa
  protected readonly selectedStopId = signal<string | null>(null);

  // Adaptador: convierte stops de routeToday al formato que espera RouteMap
  protected readonly adaptedStops = computed<RouteMapStop[]>(() => {
    const route = this.routeToday();
    if (!route) return [];

    return route.stops.map((s) => ({
      id: s.id,
      routeId: route.id,
      waypointId: s.waypoint.id,
      stopOrder: s.order, // order → stopOrder
      status:
        s.status === 'completed' // completed → visited
          ? 'visited'
          : (s.status as 'pending' | 'skipped'),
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
            ? [s.waypoint.location.lng, s.waypoint.location.lat]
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

  // ── Colaborador: acciones ─────────────────────────────────────────────────

  onVisitStop(stopId: string): void {
    // Cambia a vista mapa y selecciona el stop para foco
    this.collaboratorView.set('map');
    this.selectedStopId.set(stopId);
  }

  protected readonly isStartingRoute = signal(false);

  onStartRoute(): void {
    const route = this.routeToday();
    if (!route || this.isStartingRoute()) return;

    if (route.status === 'in_progress') return;

    this.isStartingRoute.set(true);
    this.#dashboardService.changeRouteStatus(route.id, 'in_progress').subscribe({
      next: () => {
        this.isStartingRoute.set(false);
        this.routeResource.reload();
      },
      // sin error — el servicio ya lo absorbió con EMPTY
    });
  }
}

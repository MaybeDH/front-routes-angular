import { Component, computed, inject, signal, effect, DestroyRef, HostListener } from '@angular/core';
import {
  LucideAngularModule,
  RotateCw,
  TrendingUp,
  AlertTriangle,
  Users,
  Map,
  Clock,
  Calendar,
  Navigation,
  Check,
  MapPin,
  Info,
  X,
  LucideIconData,
} from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAvatar } from '../../../../shared/components/rt-avatar/rt-avatar';
import { FeedMap } from '../../components/feed-map/feed-map';
import { DashboarService } from '../../services/dashboard.service';
import { ToastService } from '../../../../core/services/toast.service';
import { CollaboratorLive } from '../../../routes/models/route-execution/dtos/request/collaborators-live';
import { ActivityFeedItem } from '../../../reports/models/response/activity-feed';
import { AuthStore } from '../../../../store/auth.store';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RtCard, RtSkeleton, RtBadge, RtAvatar, LucideAngularModule, FeedMap],
  templateUrl: './admin-dashboard.html',
})
export class AdminDashboard {
  readonly #dashboardService = inject(DashboarService);
  readonly #toast = inject(ToastService);

  private authStore = inject(AuthStore);

  //#region Icons
  protected readonly RotateCw = RotateCw;
  protected readonly TrendingUp = TrendingUp;
  protected readonly AlertTriangle = AlertTriangle;
  protected readonly Users = Users;
  protected readonly Map = Map;
  protected readonly Clock = Clock;
  protected readonly Calendar = Calendar;
  protected readonly Info = Info;
  protected readonly X = X;
  //#endregion Icons

  //#region Aclaraciones (tooltips)
  // Texto mostrado en el ícono de info de cada KPI / sección.
  // Basados en la respuesta real del backend (dashboard-summary, activity-feed).
  protected readonly activeRoutesTooltip =
    'Rutas con estado "en progreso" en este momento, sin importar cuántas paradas tengan completadas.';
  protected readonly effectivenessTooltip =
    'Porcentaje de visitas completadas hoy sobre el total de visitas programadas para hoy. Fórmula: (visitas completadas ÷ total de visitas programadas) × 100.';
  protected readonly outOfRadiusTooltip =
    'Visitas registradas fuera del radio permitido del punto de venta asignado.';
  protected readonly collaboratorsTooltip =
    'Colaboradores que iniciaron al menos una ruta hoy. No incluye solo inicio de sesión.';
  protected readonly activityFeedTooltip =
    'Muestra los eventos más recientes registrados, sin filtrar por día de hoy.';
  protected readonly mapTooltip =
    'Última ubicación reportada por cada colaborador a partir de su visita más reciente. No es un rastreo en vivo continuo.';
  //#endregion Aclaraciones

  // ── Encabezado: saludo + fecha + reloj en vivo ────────────────────────────
  // TODO: reemplazar por el nombre real del admin autenticado.
  readonly user = this.authStore.user;

  /** Se actualiza cada segundo para alimentar reloj/saludo/fecha. */
  protected readonly now = signal(new Date());

  protected readonly greeting = computed(() => {
    const h = this.now().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  });

  protected readonly todayLabel = computed(() =>
    new Intl.DateTimeFormat('es-BO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(this.now()),
  );

  protected readonly clockLabel = computed(() =>
    new Intl.DateTimeFormat('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(this.now()),
  );

  // ── KPIs ──────────────────────────────────────────────────────────────────
  protected readonly summaryResource = this.#dashboardService.dashboardSummaryResource;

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

  /** Acción al hacer clic en una tarjeta KPI: abre el modal de detalle. */
  protected onKpiClick(kpi: 'active-routes' | 'effectiveness' | 'alerts' | 'collaborators'): void {
    this.selectedKpi.set(kpi);
  }

  protected readonly selectedKpi = signal<
    'active-routes' | 'effectiveness' | 'alerts' | 'collaborators' | null
  >(null);

  protected closeKpiModal(): void {
    this.selectedKpi.set(null);
  }

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    this.closeKpiModal();
  }

  /** Contenido del modal según el KPI seleccionado. Solo usa datos que el backend ya entrega. */
  protected readonly kpiModalContent = computed(() => {
    const kpi = this.selectedKpi();
    if (!kpi) return null;

    const map: Record<
      typeof kpi,
      { title: string; value: string; description: string; hasDetail: boolean }
    > = {
      'active-routes': {
        title: 'Rutas activas',
        value: `${this.activeRoutes() ?? 0}`,
        description: this.activeRoutesTooltip,
        hasDetail: false,
      },
      effectiveness: {
        title: 'Efectividad',
        value: `${this.effectivenessPercent() ?? 0}%`,
        description: this.effectivenessTooltip,
        hasDetail: false,
      },
      alerts: {
        title: 'Alertas',
        value: `${this.criticalAlerts() ?? 0}`,
        description: this.outOfRadiusTooltip,
        hasDetail: false,
      },
      collaborators: {
        title: 'Colaboradores',
        value: `${this.totalCollaborators() ?? 0}`,
        description: this.collaboratorsTooltip,
        hasDetail: false,
      },
    };
    return map[kpi];
  });

  // ── Mapa en vivo ──────────────────────────────────────────────────────────
  protected readonly collaboratorsLiveResource = this.#dashboardService.collaboratorsLiveResource;
  protected readonly collaboratorsList = computed<CollaboratorLive[]>(() =>
    this.collaboratorsLiveResource.hasValue() ? (this.collaboratorsLiveResource.value() ?? []) : [],
  );
  protected readonly collaboratorsLoading = computed(() =>
    this.collaboratorsLiveResource.isLoading(),
  );
  protected readonly collaboratorsError = computed(() => !!this.collaboratorsLiveResource.error());
  /** Momento del reporte de ubicación más reciente entre los colaboradores. */
  protected readonly lastReportLabel = computed(() => {
    const times = this.collaboratorsList()
      .map((c) => c.lastSeenAt)
      .filter((t): t is string => !!t);
    if (times.length === 0) return null;
    const latest = times.reduce((a, b) => (new Date(a) > new Date(b) ? a : b));
    return this.timeAgo(latest);
  });

  /** Cuántos colaboradores tienen coordenadas y se están dibujando en el mapa. */
  protected readonly mappedCount = computed(
    () => this.collaboratorsList().filter((c) => c.lastLat !== null).length,
  );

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
  protected readonly lastUpdated = signal(new Date());
  protected readonly lastUpdatedLabel = computed(() => new Intl.DateTimeFormat('es-BO', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/La_Paz' }).format(this.lastUpdated()));

  protected onRefreshMap(): void {
    this.mapRefreshing.set(true);
    this.#dashboardService.dashboardSummaryResource.reload();
    this.#dashboardService.collaboratorsLiveResource.reload();
    this.#dashboardService.activityFeedResource.reload();
    this.lastUpdated.set(new Date());
    setTimeout(() => this.mapRefreshing.set(false), 1000);
  }

  // ── Feed de actividad ─────────────────────────────────────────────────────
  protected readonly activityFeedResource = this.#dashboardService.activityFeedResource;
  protected readonly feedList = computed(() => this.activityFeedResource.value() ?? []);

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

  /** Ícono lucide por tipo de evento del feed. */
  protected feedIcon(type: ActivityFeedItem['type']) {
    const icons: Record<ActivityFeedItem['type'], LucideIconData> = {
      visit_registered: MapPin,
      visit_out_of_radius: AlertTriangle,
      route_started: Navigation,
      route_completed: Check,
    };
    return icons[type];
  }

  /** Clase de color de texto por tipo de evento. */
  protected feedColor(type: ActivityFeedItem['type']): string {
    const colors: Record<ActivityFeedItem['type'], string> = {
      visit_registered: 'text-amber-500',
      visit_out_of_radius: 'text-red-500',
      route_started: 'text-blue-500',
      route_completed: 'text-green-500',
    };
    return colors[type];
  }

  // ── Notificación de errores ──────────────────────────────────────────────
  readonly #errorNotified = signal(false);

  constructor() {
    // Reloj en vivo (limpiado al destruir el componente).
    const clockId = setInterval(() => this.now.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(clockId));

    effect(() => {
      const hasError =
        this.summaryResource.error() ||
        this.collaboratorsLiveResource.error() ||
        this.activityFeedResource.error();
      if (hasError && !this.#errorNotified()) {
        this.#errorNotified.set(true);
        this.#toast.error('Error al cargar', 'No se pudieron obtener los datos del dashboard.');
      }
      if (!hasError) {
        this.#errorNotified.set(false);
      }
    });
  }
}

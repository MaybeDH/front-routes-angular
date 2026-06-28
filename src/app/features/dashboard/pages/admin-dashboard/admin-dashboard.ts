import { Component, computed, inject, signal, effect } from '@angular/core';
import {
  LucideAngularModule,
  RotateCw,
  TrendingUp,
  AlertTriangle,
  Users,
  Map,
  Clock,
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

@Component({
  selector: 'app-admin-dashboard',
  imports: [RtCard, RtSkeleton, RtBadge, RtAvatar, LucideAngularModule, FeedMap],
  templateUrl: './admin-dashboard.html',
})
export class AdminDashboard {
  readonly #dashboardService = inject(DashboarService);
  readonly #toast = inject(ToastService);

  //#region Icons
  protected readonly RotateCw = RotateCw;
  protected readonly TrendingUp = TrendingUp;
  protected readonly AlertTriangle = AlertTriangle;
  protected readonly Users = Users;
  protected readonly Map = Map;
  protected readonly Clock = Clock;
  //#endregion Icons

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

  // ── Mapa en vivo ──────────────────────────────────────────────────────────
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

  // ── Notificación de errores ──────────────────────────────────────────────
  readonly #errorNotified = signal(false);

  constructor() {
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

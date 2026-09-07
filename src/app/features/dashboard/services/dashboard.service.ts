import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { RouteExecutionService } from '../../routes/services/route-execution.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, from, Observable, throwError } from 'rxjs';
import { DashboardApiService } from './dashboard-api.service';
import { VisitService } from '../../visits/service/visit.service';
import { RouteExecutionToday } from '../../routes/models/route-execution/dtos/response/route-execution-today';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { VisitQueueService } from '../../../core/services/visit-queue.service';
import { RouteTodayCacheService } from '../../../core/services/route-today-cache.service';
import { withCacheFallback } from '../../../core/offline/cache-fallback';
import { AuthStore } from '../../../store/auth.store';
import { RouteStatus } from '../../routes/models/route-execution/enums/route-status.enum';
import { isOfflineFailure } from '../../../core/offline/offline-failure';

@Injectable({ providedIn: 'root' })
export class DashboarService {
  private readonly routeService = inject(RouteExecutionService);
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly visitQueue = inject(VisitQueueService);
  private readonly routeTodayCache = inject(RouteTodayCacheService);
  private readonly authStore = inject(AuthStore);

  private get todayString(): string {
    return new Date().toISOString().split('T')[0];
  }

  /** True while the dashboard is showing a cached route instead of a fresh one. */
  readonly routeTodayFromCache = signal(false);

  // Collaboratorservices
  routeTodayResource = rxResource<RouteExecutionToday | null, void>({
    stream: () => this.loadRouteToday(),
  });

  /**
   * Reads today's route from the network, writing every successful answer through
   * to the offline cache. If the request fails and a same-day cached answer exists
   * for the active tenant, that answer is emitted instead — so the resource ends up
   * with a *value*, not an error, and the caller's error UI stays reserved for the
   * genuine "offline and nothing cached" case.
   */
  private loadRouteToday(): Observable<RouteExecutionToday | null> {
    const source = this.routeService.getRouteExecutionToday();
    const tenantId = this.authStore.activeTenantId();
    // Sin tenant activo no hay a quien atribuir el cache; el tenantGuard ya
    // manda al selector, asi que solo se pide a la red.
    if (!tenantId) return source;

    const dateKey = this.todayString;
    return source.pipe(
      withCacheFallback<RouteExecutionToday | null>(
        {
          save: (route) => this.routeTodayCache.save(tenantId, dateKey, route),
          load: () => this.routeTodayCache.get(tenantId, dateKey),
        },
        (usedCache) => this.routeTodayFromCache.set(usedCache),
      ),
    );
  }

  /**
   * Cambia el estado de la ejecucion, con la cola como respaldo SOLO cuando no
   * se llego al servidor.
   *
   * Antes cualquier error caia en la cola y devolvia EMPTY, con dos
   * consecuencias: un 403 quedaba encolado como si fuera falta de señal y
   * despues se archivaba como error terminal invisible, y el llamador no
   * recibia ni valor ni error, asi que su spinner no se apagaba nunca.
   * Emitir al persistir y propagar el resto arregla las dos.
   */
  changeRouteStatus(
    routeExecutionId: string,
    status: string,
    startTime?: string,
  ): Observable<unknown> {
    return this.routeService.changeStatus(routeExecutionId, status as RouteStatus).pipe(
      catchError((error: unknown) => {
        if (!isOfflineFailure(error)) return throwError(() => error);
        return from(this.visitQueue.enqueueRouteStatus(routeExecutionId, status, startTime));
      }),
    );
  }

  // ── Admin: KPIs superiores ───────────────────────────────
  dashboardSummaryResource = rxResource({
    stream: () => this.dashboardApi.getSummary(),
  });

  // ── Admin: mapa con colaboradores en vivo ────────────────
  collaboratorsLiveResource = rxResource<CollaboratorLive[], void>({
    stream: () => this.dashboardApi.getLiveCollaborators(),
  });

  // ── Admin: actividad reciente (visitas de hoy) ───────────
  activityFeedResource = rxResource({
    stream: () =>
      this.dashboardApi.getActivityFeed({
        limit: 10,
        fromDate: this.todayString,
      }),
  });

  // ── Admin: rutas activas de hoy ──────────────────────────
  routesActiveTodayResource = rxResource({
    stream: () =>
      this.routeService.findAllRouteExecutions({
        status: RouteStatus.IN_PROGRESS,
        scheduledDate: this.todayString,
      }),
  });
}

import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { RouteExecutionService } from '../../routes/services/route-execution.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, from, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { ReportsService } from '../../reports/services/reports.service';
import { VisitService } from '../../visits/service/visit.service';
import { RouteExecutionToday } from '../../routes/models/route-execution/dtos/response/route-execution-today';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { VisitQueueService } from '../../../core/services/visit-queue.service';
import { RouteTodayCacheService } from '../../../core/services/route-today-cache.service';
import { AuthStore } from '../../../store/auth.store';
import { RouteStatus } from '../../routes/models/route-execution/enums/route-status.enum';

@Injectable({ providedIn: 'root' })
export class DashboarService {
  private readonly routeService = inject(RouteExecutionService);
  private readonly reportService = inject(ReportsService);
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
    const tenantId = this.authStore.activeTenantId();
    const dateKey = this.todayString;

    return this.routeService.getRouteExecutionToday().pipe(
      tap((route) => {
        this.routeTodayFromCache.set(false);
        if (tenantId) void this.routeTodayCache.save(tenantId, dateKey, route);
      }),
      catchError((error: unknown) => {
        if (!tenantId) return throwError(() => error);
        return from(this.routeTodayCache.get(tenantId, dateKey)).pipe(
          switchMap((cached) => {
            if (cached === undefined) return throwError(() => error);
            this.routeTodayFromCache.set(true);
            return of(cached);
          }),
        );
      }),
    );
  }

  changeRouteStatus(routeExecutionId: string, status: string, startTime?: string) {
    return this.routeService.changeStatus(routeExecutionId, status as any).pipe(
      catchError(() => {
        this.visitQueue.enqueueRouteStatus(routeExecutionId, status, startTime);
        return EMPTY;
      }),
    );
  }

  // ── Admin: KPIs superiores ───────────────────────────────
  dashboardSummaryResource = rxResource({
    stream: () => this.reportService.getDashboardSummary(),
  });

  // ── Admin: mapa con colaboradores en vivo ────────────────
  collaboratorsLiveResource = rxResource<CollaboratorLive[], void>({
    stream: () => this.reportService.getLiveCollaborators(),
  });

  // ── Admin: actividad reciente (visitas de hoy) ───────────
  activityFeedResource = rxResource({
    stream: () =>
      this.reportService
        .getActivityFeed({
          limit: 10,
          fromDate: this.todayString,
        })
  });

  // ── Admin: rutas activas de hoy ──────────────────────────
  routesActiveTodayResource = rxResource({
    stream: () =>
      this.routeService
        .findAllRouteExecutions({
          status: RouteStatus.IN_PROGRESS,
          scheduledDate: this.todayString,
        }),
  });
}

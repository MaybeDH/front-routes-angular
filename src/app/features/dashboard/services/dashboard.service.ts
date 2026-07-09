import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { RouteExecutionService } from '../../routes/services/route-execution.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, map } from 'rxjs';
import { ReportsService } from '../../reports/services/reports.service';
import { VisitService } from '../../visits/service/visit.service';
import { RouteExecutionToday } from '../../routes/models/route-execution/dtos/response/route-execution-today';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { VisitQueueService } from '../../../core/services/visit-queue.service';
import { RouteStatus } from '../../routes/models/route-execution/enums/route-status.enum';

@Injectable({ providedIn: 'root' })
export class DashboarService {
  private readonly routeService = inject(RouteExecutionService);
  private readonly reportService = inject(ReportsService);
  private readonly visitQueue = inject(VisitQueueService);

  private get todayString(): string {
    return new Date().toISOString().split('T')[0];
  }

  // Collaboratorservices
  routeTodayResource = rxResource<RouteExecutionToday | null, void>({
    stream: () =>
      this.routeService.getRouteExecutionToday(),
  });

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

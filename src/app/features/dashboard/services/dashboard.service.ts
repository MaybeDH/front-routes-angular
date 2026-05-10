import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { RouteExecutionService } from '../../routes/services/route-execution.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ReportsService } from '../../reports/services/reports.service';
import { VisitService } from '../../visits/service/visit.service';

@Injectable({ providedIn: 'root' })
export class DashboarService {
  private readonly routeService = inject(RouteExecutionService);
  private readonly reportService = inject(ReportsService);
  private readonly visitService = inject(VisitService);

  private get todayString(): string {
    return new Date().toISOString().split('T')[0];
  }

  // Collaboratorservices
  routeTodayResource = rxResource({
    stream: () =>
      this.routeService.getRouteExecutionToday().pipe(map((response) => response.data[0] ?? null)),
  });

  changeRouteStatus(routeExecutionId: string, status: string) {
    return this.routeService.changeStatus(routeExecutionId, status as any);
  }

  // ── Admin: KPIs superiores ───────────────────────────────
  dashboardSummaryResource = rxResource({
    stream: () => this.reportService.getDashboardSummary().pipe(map((res) => res.data)),
  });

  // ── Admin: mapa con colaboradores en vivo ────────────────
  collaboratorsLiveResource = rxResource({
    stream: () => this.reportService.getLiveCollaborators().pipe(map((res) => res.data)),
  });

  // ── Admin: actividad reciente (visitas de hoy) ───────────
  activityFeedResource = rxResource({
    stream: () =>
      this.reportService
        .getActivityFeed({
          limit: 10,
          fromDate: this.todayString,
        })
        .pipe(map((res) => res.data)),
  });

  // ── Admin: rutas activas de hoy ──────────────────────────
  routesActiveTodayResource = rxResource({
    stream: () =>
      this.routeService
        .findAllRouteExecutions({
          status: 'in_progress',
          scheduledDate: this.todayString,
        })
        .pipe(map((res) => res.data)),
  });
}

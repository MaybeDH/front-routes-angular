import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  PaginatedData,
} from '../../../models/api-response.model';

import { DashboardSumary } from '../models/response/dashboard-sumary';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { ActivityFeedFilters } from '../models/request/activity-feed-filters';
import { ActivityFeedItem } from '../models/response/activity-feed';
import { KpiFilters } from '../models/request/kpi-filters';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { KpiData } from '../models/response/kpi-data';
import { VisitFrequency } from '../../../models/enums/visit-frequency.enum';
import { VisitFrequencyItem } from '../models/response/visit-frecuency-item';
import { AnalyticsFilters } from '../models/request/analytics-filters';
import { ActivityCalendar, AnalyticsReport, AnalyticsTrend } from '../models/response/analytics-report';

const baseUrl = `${environment.baseUrl}/reports`;

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);

  getKpis(filters: KpiFilters = {}): Observable<KpiData> {
    return this.http
      .get<ApiSuccessResponse<KpiData>>(`${baseUrl}/kpis`, {
        params: {
          ...(filters.startDate && { startDate: filters.startDate }),
          ...(filters.endDate && { endDate: filters.endDate }),
          ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
  getAnalytics(filters: AnalyticsFilters): Observable<AnalyticsReport> {
    return this.http
      .get<ApiSuccessResponse<AnalyticsReport>>(`${baseUrl}/analytics`, {
        params: this.analyticsParams(filters),
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  getActivityCalendar(filters: AnalyticsFilters): Observable<ActivityCalendar> {
    return this.http
      .get<ApiSuccessResponse<ActivityCalendar>>(`${baseUrl}/activity-calendar`, {
        params: this.analyticsParams(filters),
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  getAnalyticsTrend(filters: AnalyticsFilters): Observable<AnalyticsTrend> {
    return this.http
      .get<ApiSuccessResponse<AnalyticsTrend>>(`${baseUrl}/analytics/trend`, {
        params: this.analyticsParams(filters),
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  exportAnalyticsPdf(filters: AnalyticsFilters): Observable<Blob> {
    return this.http.get(`${baseUrl}/analytics/export`, {
      params: this.analyticsParams(filters),
      responseType: 'blob',
    });
  }

  private analyticsParams(filters: AnalyticsFilters) {
    return {
      startDate: filters.startDate,
      endDate: filters.endDate,
      ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
      ...(filters.templateId && { templateId: filters.templateId }),
      ...(filters.waypointId && { waypointId: filters.waypointId }),
    };
  }
  public getLiveCollaborators(): Observable<CollaboratorLive[]> {
    return this.http
      .get<
        ApiSuccessResponse<CollaboratorLive[]>
      >(`${baseUrl}/collaborators-live`, { context: new HttpContext().set(SKIP_GLOBAL_ERROR, true) })
      .pipe(map((response) => response.data));
  }
  public getDashboardSummary(): Observable<DashboardSumary> {
    return this.http
      .get<
        ApiSuccessResponse<DashboardSumary>
      >(`${baseUrl}/dashboard-summary`, { context: new HttpContext().set(SKIP_GLOBAL_ERROR, true) })
      .pipe(map((response) => response.data));
  }

  public getActivityFeed(filters: ActivityFeedFilters = {}): Observable<ActivityFeedItem[]> {
    return this.http
      .get<ApiSuccessResponse<ActivityFeedItem[]>>(`${baseUrl}/activity-feed`, {
        params: {
          ...(filters.limit && { limit: filters.limit }),
          ...(filters.fromDate && { fromDate: filters.fromDate }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((res) => res.data));
  }
  public getVisitFrecuency(filters: {
    page?: number;
    limit?: number;
    search?: string;
    templateId?: string;
  }): Observable<PaginatedData<VisitFrequencyItem>> {
    return this.http
      .get<ApiPaginatedResponse<VisitFrequencyItem>>(`${baseUrl}/waypoint-frequency`, {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.search && { search: filters.search }),
          ...(filters.templateId && { templateId: filters.templateId }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((res) => res.data));
  }
}

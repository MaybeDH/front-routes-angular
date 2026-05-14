import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';

import { DashboardSumary } from '../models/response/dashboard-sumary';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { ActivityFeedFilters } from '../models/request/activity-feed-filters';
import { ActivityFeedItem } from '../models/response/activity-feed';
import { KpiFilters } from '../models/request/kpi-filters';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { KpiData } from '../models/response/kpi-data';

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
}

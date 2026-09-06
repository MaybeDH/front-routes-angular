import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { AnalyticsFilters } from '../models/request/analytics-filters';
import { ActivityCalendar, AnalyticsReport, AnalyticsTrend } from '../models/response/analytics-report';

const baseUrl = `${environment.baseUrl}/reports`;

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);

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

  private analyticsParams(filters: AnalyticsFilters) {
    return {
      startDate: filters.startDate,
      endDate: filters.endDate,
      ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
      ...(filters.templateId && { templateId: filters.templateId }),
      ...(filters.waypointId && { waypointId: filters.waypointId }),
    };
  }
}

import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { ActivityFeedFilters } from '../models/request/activity-feed-filters';
import { ActivityFeedItem } from '../models/response/activity-feed';
import { DashboardSummary } from '../models/response/dashboard-summary';

/**
 * Dashboard-owned reads.
 *
 * These endpoints live under the backend's `/reports` prefix but answer
 * dashboard questions — live operation state, not historical analytics. They
 * used to hang off the analytics service, which made the dashboard reach into
 * another feature for its own data.
 */
const baseUrl = `${environment.baseUrl}/reports`;

@Injectable({ providedIn: 'root' })
export class DashboardApiService {
  private readonly http = inject(HttpClient);

  getSummary(): Observable<DashboardSummary> {
    return this.http
      .get<
        ApiSuccessResponse<DashboardSummary>
      >(`${baseUrl}/dashboard-summary`, { context: new HttpContext().set(SKIP_GLOBAL_ERROR, true) })
      .pipe(map((response) => response.data));
  }

  getLiveCollaborators(): Observable<CollaboratorLive[]> {
    return this.http
      .get<
        ApiSuccessResponse<CollaboratorLive[]>
      >(`${baseUrl}/collaborators-live`, { context: new HttpContext().set(SKIP_GLOBAL_ERROR, true) })
      .pipe(map((response) => response.data));
  }

  getActivityFeed(filters: ActivityFeedFilters = {}): Observable<ActivityFeedItem[]> {
    return this.http
      .get<ApiSuccessResponse<ActivityFeedItem[]>>(`${baseUrl}/activity-feed`, {
        params: {
          ...(filters.limit && { limit: filters.limit }),
          ...(filters.fromDate && { fromDate: filters.fromDate }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
}

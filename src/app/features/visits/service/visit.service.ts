import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient, HttpContext } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { HistoryVisits } from '../models/request/history-visit.response';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { AuditMap } from '../models/request/audit-map';
export interface VisitFilters {
  status?: string;
  fromDate?: string;
  toDate?: string;
  userTenantId?: string;
}
const baseUrl = `${environment.baseUrl}/visit`;

@Injectable({ providedIn: 'root' })
export class VisitService {
  private readonly http = inject(HttpClient);

  public getVisits(filters: VisitFilters = {}): Observable<HistoryVisits[]> {
    return this.http
      .get<ApiSuccessResponse<HistoryVisits[]>>(`${baseUrl}`, {
        params: {
          ...(filters.status && { status: filters.status }),
          ...(filters.fromDate && { fromDate: filters.fromDate }),
          ...(filters.toDate && { toDate: filters.toDate }),
          ...(filters.userTenantId && { userTenantId: filters.userTenantId }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  public getAuditMap(visitId: string): Observable<AuditMap> {
    return this.http
      .get<ApiSuccessResponse<AuditMap>>(`${baseUrl}/${visitId}/audit-map`)
      .pipe(map((response) => response.data));
  }
}

import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { HistoryVisits } from '../../../models/visits/history-visit.response';
export interface VisitFilters {
  status?: string;
  fromDate?: string;
  toDate?: string;
}
const baseUrl = `${environment.baseUrl}/visit`;

@Injectable({ providedIn: 'root' })
export class VisitService {
  private readonly http = inject(HttpClient);

  public getVisits(filters: VisitFilters = {}): Observable<ApiSuccessResponse<HistoryVisits[]>> {
    return this.http.get<ApiSuccessResponse<HistoryVisits[]>>(`${baseUrl}`, {
      params: {
        ...(filters.status && { status: filters.status }),
        ...(filters.fromDate && { fromDate: filters.fromDate }),
        ...(filters.toDate && { toDate: filters.toDate }),
      },
    });
  }
}

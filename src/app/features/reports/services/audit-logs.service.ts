import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiPaginatedResponse } from '../../../models/api-response.model';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { AuditLogFilters } from '../models/request/audit-log-filters';
import { AuditLog } from '../models/response/audit-log';
const baseUrl = `${environment.baseUrl}/audit-logs`;

@Injectable({ providedIn: 'root' })
export class VisitProofService {
  private readonly http = inject(HttpClient);
   getAuditLogs(filters: AuditLogFilters = {}): Observable<ApiPaginatedResponse<AuditLog>> {
      return this.http.get<ApiPaginatedResponse<AuditLog>>(`${baseUrl}`, {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.startDate && { startDate: filters.startDate }),
          ...(filters.endDate && { endDate: filters.endDate }),
          ...(filters.userId && { userId: filters.userId }),
          ...(filters.action && { action: filters.action }),
          ...(filters.entity && { entity: filters.entity }),
        },
      });
    }
}

import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiPaginatedResponse, PaginatedData } from '../../../models/api-response.model';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { AuditLogFilters } from '../models/audit-log-filters';
import { AuditLog } from '../models/audit-log';

const baseUrl = `${environment.baseUrl}/audit-logs`;

@Injectable({ providedIn: 'root' })
export class AuditLogsService {
  private readonly http = inject(HttpClient);

  getAuditLogs(filters: AuditLogFilters = {}): Observable<PaginatedData<AuditLog>> {
    return this.http
      .get<ApiPaginatedResponse<AuditLog>>(`${baseUrl}`, {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.startDate && { startDate: filters.startDate }),
          ...(filters.endDate && { endDate: filters.endDate }),
          ...(filters.userId && { userId: filters.userId }),
          ...(filters.action && { action: filters.action }),
          ...(filters.entity && { entity: filters.entity }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
}

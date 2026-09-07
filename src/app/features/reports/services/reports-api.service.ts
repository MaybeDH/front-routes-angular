import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { ReportCatalogEntry, ReportDocument } from '../models/report-document';

const baseUrl = `${environment.baseUrl}/reports`;

/**
 * Reads the report catalog and the transport-safe report definitions.
 * No PDF crosses this boundary: the browser builds it from the definition.
 */
@Injectable({ providedIn: 'root' })
export class ReportsApiService {
  private readonly http = inject(HttpClient);

  getCatalog(): Observable<ReportCatalogEntry[]> {
    return this.http
      .get<ApiSuccessResponse<ReportCatalogEntry[]>>(`${baseUrl}/catalog`, {
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  /**
   * Route runs for the execution picker. Labelled by the backend so the option
   * text carries the same Spanish dates the report itself prints.
   */
  getExecutionOptions(filters: Record<string, string>): Observable<{ id: string; name: string }[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value);
    }

    return this.http
      .get<ApiSuccessResponse<{ id: string; name: string }[]>>(`${baseUrl}/executions`, {
        params,
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  getDocument(reportId: string, filters: Record<string, string>): Observable<ReportDocument> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value);
    }

    return this.http
      .get<ApiSuccessResponse<ReportDocument>>(`${baseUrl}/document/${reportId}`, {
        params,
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
}

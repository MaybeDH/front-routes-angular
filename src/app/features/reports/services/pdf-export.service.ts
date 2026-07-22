import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { KpiFilters } from '../models/request/kpi-filters';

const baseUrl = `${environment.baseUrl}/reports`;

@Injectable({ providedIn: 'root' })
export class PdfExportService {
  private readonly http = inject(HttpClient);

  /** Pide el PDF de KPIs al backend con los filtros activos. Devuelve el binario. */
  exportKpisPdf(filters: KpiFilters = {}): Observable<Blob> {
    return this.http.get(`${baseUrl}/kpis/export`, {
      params: {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
      },
      responseType: 'blob',
      context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
    });
  }

  /** Toma el blob recibido y fuerza la descarga en el navegador. */
  triggerDownload(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }
}
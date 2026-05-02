import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { VisitSettings } from '../../../models/tenant/settings/visit-settings.dto';

const baseUrl = `${environment.baseUrl}/tenant-settings`;

@Injectable({ providedIn: 'root' })
export class TenantSettingsService {
  private readonly http = inject(HttpClient);

  public getVisitSettings(): Observable<ApiSuccessResponse<VisitSettings>> {
    return this.http.get<ApiSuccessResponse<VisitSettings>>(`${baseUrl}/visit`);
  }

  public upateSettings(body: VisitSettings): Observable<ApiSuccessResponse<VisitSettings>> {
    return this.http.patch<ApiSuccessResponse<VisitSettings>>(`${baseUrl}/visit`, body);
  }
}

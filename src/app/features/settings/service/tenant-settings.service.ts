import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { TenantVisitSettings } from '../../tenant/models/tenant-visit-settings.model';

const baseUrl = `${environment.baseUrl}/tenant-settings`;

@Injectable({ providedIn: 'root' })
export class TenantSettingsService {
  private readonly http = inject(HttpClient);

  public getVisitSettings(): Observable<ApiSuccessResponse<TenantVisitSettings>> {
    return this.http.get<ApiSuccessResponse<TenantVisitSettings>>(`${baseUrl}/visit`);
  }

  public updateSettings(
    body: TenantVisitSettings,
  ): Observable<ApiSuccessResponse<TenantVisitSettings>> {
    return this.http.patch<ApiSuccessResponse<TenantVisitSettings>>(`${baseUrl}/visit`, body);
  }
}

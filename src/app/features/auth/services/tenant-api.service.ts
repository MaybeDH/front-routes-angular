import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateTenantData,
  JoinByCodeResult,
  OnboardingResponse,
  TenantSummary,
} from '../../../models/user.model';
import { ApiSuccessResponse } from '../../../models/api-response.model';

const baseUrl = `${environment.baseUrl}/tenant`;

@Injectable({ providedIn: 'root' })
export class TenantApiService {
  private readonly http = inject(HttpClient);

  getMyTenants(): Observable<ApiSuccessResponse<TenantSummary[]>> {
    return this.http.get<ApiSuccessResponse<TenantSummary[]>>(`${baseUrl}/select-tenant`);
  }

  createFirstTenant(data: CreateTenantData): Observable<ApiSuccessResponse<OnboardingResponse>> {
    return this.http.post<ApiSuccessResponse<OnboardingResponse>>(`${baseUrl}/onboarding`, data);
  }

  joinByCode(code: string): Observable<ApiSuccessResponse<JoinByCodeResult>> {
    return this.http.post<ApiSuccessResponse<JoinByCodeResult>>(`${baseUrl}/join-by-code`, {
      code,
    });
  }
}

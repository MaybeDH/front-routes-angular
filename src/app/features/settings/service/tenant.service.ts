import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';

const baseUrl = `${environment.baseUrl}/tenant/collaborators`;

@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly http = inject(HttpClient);

  //TODO definir que objeto retornará
  public updateCollaboratorStatus(
    userTenantId: string,
    isActive: boolean,
  ): Observable<ApiSuccessResponse<any>> {
    return this.http.patch<ApiSuccessResponse<any>>(`${baseUrl}/${userTenantId}/status`, {
      isActive,
    });
  }
  public deleteCollaborator(userTenantId: string): Observable<ApiSuccessResponse<null>> {
    return this.http.delete<ApiSuccessResponse<null>>(`${baseUrl}/${userTenantId}`);
  }
  //TODO definir que objeto retornará
  public addCollaborator(email: string): Observable<ApiSuccessResponse<any>> {
    return this.http.post<ApiSuccessResponse<any>>(`${baseUrl}`, { email });
  }
}

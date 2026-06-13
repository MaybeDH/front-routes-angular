import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { InvitationCode } from '../../../models/user.model';

const baseUrl = `${environment.baseUrl}/tenant/collaborators`;
const tenantUrl = `${environment.baseUrl}/tenant`;

@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly http = inject(HttpClient);

  public getInvitationCode(): Observable<ApiSuccessResponse<InvitationCode>> {
    return this.http.get<ApiSuccessResponse<InvitationCode>>(`${tenantUrl}/invitation-code`);
  }

  public regenerateInvitationCode(): Observable<ApiSuccessResponse<InvitationCode>> {
    return this.http.patch<ApiSuccessResponse<InvitationCode>>(
      `${tenantUrl}/invitation-code/regenerate`,
      {},
    );
  }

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

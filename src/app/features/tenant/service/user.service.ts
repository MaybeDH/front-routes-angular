import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient, HttpContext } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { UsersData } from '../../../models/user.model';
import type { Collaborator } from '../interfaces/collaborators.interface';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';

const baseUrl = `${environment.baseUrl}/users`;
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);

  public getAll(): Observable<ApiSuccessResponse<UsersData>> {
    return this.http.get<ApiSuccessResponse<UsersData>>(`${baseUrl}`);
  }
  public getCollaborators(): Observable<Collaborator[]> {
    return this.http
      .get<ApiSuccessResponse<Collaborator[]>>(`${baseUrl}/collaborators`, {
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  public getMembers(): Observable<Collaborator[]> {
    return this.http
      .get<ApiSuccessResponse<Collaborator[]>>(`${baseUrl}/members`, {
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
  public getMemberId(id:string): Observable<Collaborator> {
    return this.http
      .get<ApiSuccessResponse<Collaborator>>(`${baseUrl}/member/${id}`, {
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
}

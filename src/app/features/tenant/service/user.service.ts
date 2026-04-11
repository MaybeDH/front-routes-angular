import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { UsersData } from '../../../models/user.model';

const baseUrl = `${environment.baseUrl}/users`;
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);

  public getAll(): Observable<ApiSuccessResponse<UsersData>> {
    return this.http.get<ApiSuccessResponse<UsersData>>(`${baseUrl}`);
  }
  public getDrivers(): Observable<ApiSuccessResponse<any>> {
    return this.http.get<ApiSuccessResponse<any>>(`${baseUrl}/drivers`);
  }
}

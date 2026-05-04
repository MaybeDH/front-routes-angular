import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({providedIn: 'root'})
export class UserSettingsService {
    
  private readonly http = inject(HttpClient);

  //TODO definir el objeto retornado
  changePassword(oldPassword: string, newPassword: string):Observable<ApiSuccessResponse<any>> {
    return this.http.put<ApiSuccessResponse<any>>(`${baseUrl}/change-password`,{ oldPassword, newPassword })
  }
}
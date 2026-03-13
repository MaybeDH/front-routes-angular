import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthTokens, LoginCredentials, User } from '../../../models/user.model';
import { ApiSuccessResponse } from '../../../models/api-response.model';

const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  login(credentials: LoginCredentials): Observable<ApiSuccessResponse<AuthTokens>> {
    return this.http.post<ApiSuccessResponse<AuthTokens>>(`${baseUrl}/login`, credentials);
  }

  refreshToken(refreshToken: string): Observable<ApiSuccessResponse<AuthTokens>> {
    return this.http.post<ApiSuccessResponse<AuthTokens>>(`${baseUrl}/refresh`, { refreshToken });
  }

  logout(): Observable<ApiSuccessResponse<{ message: string }>> {
    return this.http.post<ApiSuccessResponse<{ message: string }>>(`${baseUrl}/logout`, {});
  }

  getMe(): Observable<ApiSuccessResponse<User>> {
    return this.http.get<ApiSuccessResponse<User>>(`${baseUrl}/me`);
  }

  changePassword(
    oldPassword: string,
    newPassword: string,
  ): Observable<ApiSuccessResponse<{ message: string }>> {
    return this.http.put<ApiSuccessResponse<{ message: string }>>(`${baseUrl}/change-password`, {
      oldPassword,
      newPassword,
    });
  }
}

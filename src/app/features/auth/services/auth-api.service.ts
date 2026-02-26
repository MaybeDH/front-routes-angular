import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthTokens, LoginCredentials, User } from '../../../models/user.model';

const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  login(credentials: LoginCredentials): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(`${baseUrl}/login`, credentials);
  }

  refreshToken(refreshToken: string): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(`${baseUrl}/refresh`, { refreshToken });
  }

  logout(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${baseUrl}/logout`, {});
  }

  getMe(): Observable<User> {
    return this.http.get<User>(`${baseUrl}/me`);
  }

  changePassword(oldPassword: string, newPassword: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${baseUrl}/change-password`, {
      oldPassword,
      newPassword,
    });
  }
}

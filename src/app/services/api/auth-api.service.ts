import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthResponse, LoginCredentials, User } from '../../models/user.model';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';

const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  login(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${baseUrl}/login`, credentials, {
      params: {
        take: 10,
        hola: 'mundo',
      },
    });
  }

  refreshToken(refreshToken: string): Observable<AuthResponse> {
    // const refreshToken = localStorage.getItem('refresh_token');
    return this.http.post<AuthResponse>(`${baseUrl}/auth/refresh`, { refreshToken });
  }

  logout(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${baseUrl}/auth/logout`, {});
  }

  getMe(): Observable<User> {
    return this.http.get<User>(`${baseUrl}/auth/me`);
  }

  changePassword(oldPassword: string, newPassword: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${baseUrl}/auth/change-password`, {
      oldPassword,
      newPassword,
    });
  }
}

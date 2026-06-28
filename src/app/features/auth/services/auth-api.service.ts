import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AuthTokens,
  LoginCredentials,
  RegisterData,
  VerifyRegistrationResponse,
  RegisterWithCodeData,
  RegisterWithCodeResponse,
  TenantByCode,
  User,
} from '../../../models/user.model';
import { ApiSuccessResponse } from '../../../models/api-response.model';

const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  register(data: RegisterData): Observable<ApiSuccessResponse<null>> {
    return this.http.post<ApiSuccessResponse<null>>(`${baseUrl}/register`, data);
  }

  verifyRegistration(email: string, code: string): Observable<ApiSuccessResponse<VerifyRegistrationResponse>> {
    return this.http.post<ApiSuccessResponse<VerifyRegistrationResponse>>(
      `${baseUrl}/verify-registration`,
      { email, code },
    );
  }

  resendVerification(email: string): Observable<ApiSuccessResponse<null>> {
    return this.http.post<ApiSuccessResponse<null>>(`${baseUrl}/resend-verification`, { email });
  }

  getTenantByCode(code: string): Observable<ApiSuccessResponse<TenantByCode>> {
    return this.http.get<ApiSuccessResponse<TenantByCode>>(`${baseUrl}/tenant-by-code/${code}`);
  }

  registerWithCode(
    data: RegisterWithCodeData,
  ): Observable<ApiSuccessResponse<RegisterWithCodeResponse>> {
    return this.http.post<ApiSuccessResponse<RegisterWithCodeResponse>>(
      `${baseUrl}/register-with-code`,
      data,
    );
  }

  login(credentials: LoginCredentials): Observable<ApiSuccessResponse<AuthTokens>> {
    return this.http.post<ApiSuccessResponse<AuthTokens>>(`${baseUrl}/login`, credentials);
  }

  forgotPassword(email: string): Observable<ApiSuccessResponse<null>> {
    return this.http.post<ApiSuccessResponse<null>>(`${baseUrl}/forgot-password`, { email });
  }

  resetPassword(token: string, newPassword: string): Observable<ApiSuccessResponse<null>> {
    return this.http.post<ApiSuccessResponse<null>>(`${baseUrl}/reset-password`, {
      token,
      newPassword,
    });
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

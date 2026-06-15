import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, tap } from 'rxjs';
import { AuthApiService } from '../../../services/auth-api.service';
import { TenantApiService } from '../../../services/tenant-api.service';
import { LoginService } from '../../login/services/login.service';
import { AuthStore } from '../../../../../store/auth.store';
import {
  JoinByCodeResult,
  LoginCredentials,
  RegisterWithCodeData,
  TenantByCode,
} from '../../../../../models/user.model';

@Injectable({ providedIn: 'root' })
export class JoinService {
  private authApi = inject(AuthApiService);
  private tenantApi = inject(TenantApiService);
  private loginService = inject(LoginService);
  private authStore = inject(AuthStore);

  validateCode(code: string): Observable<TenantByCode> {
    return this.authApi.getTenantByCode(code).pipe(map((res) => res.data));
  }

  registerWithCode(data: RegisterWithCodeData): Observable<void> {
    return this.authApi.registerWithCode(data).pipe(
      tap((res) => {
        this.authStore.setTokens(res.data.tokens);
        this.authStore.setActiveTenant(res.data.tenant.id);
      }),
      switchMap(() => this.authApi.getMe()),
      map((me) => {
        this.authStore.setUser(me.data);
      }),
    );
  }

  loginAndJoin(credentials: LoginCredentials, code: string): Observable<JoinByCodeResult> {
    return this.loginService.login(credentials).pipe(
      switchMap(() => this.tenantApi.joinByCode(code)),
      map((res) => res.data),
    );
  }

  joinAuthenticated(code: string): Observable<JoinByCodeResult> {
    return this.tenantApi.joinByCode(code).pipe(map((res) => res.data));
  }
}

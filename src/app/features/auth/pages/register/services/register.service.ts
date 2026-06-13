import { inject, Injectable } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { AuthApiService } from '../../../services/auth-api.service';
import { TenantApiService } from '../../../services/tenant-api.service';
import { AuthStore } from '../../../../../store/auth.store';
import {
  OnboardingResponse,
  RegisterData,
  User,
} from '../../../../../models/user.model';
import { ApiSuccessResponse } from '../../../../../models/api-response.model';

@Injectable({ providedIn: 'root' })
export class RegisterService {
  private authApi = inject(AuthApiService);
  private tenantApi = inject(TenantApiService);
  private authStore = inject(AuthStore);

  /**
   * Caso 1 (paso 1): registra al Usuario Principal y deja la sesión autenticada
   * (tokens + user) lista para el flujo de creación de empresa.
   */
  registerAccount(data: RegisterData): Observable<ApiSuccessResponse<User>> {
    return this.authApi.register(data).pipe(
      tap((res) => this.authStore.setTokens(res.data.tokens)),
      switchMap(() => this.authApi.getMe()),
      tap((res) => this.authStore.setUser(res.data)),
    );
  }

  /**
   * Caso 1 (paso 2): crea la primera empresa, fija el tenant activo y refresca
   * el usuario para obtener el rol de tenant (ADMIN).
   */
  createCompany(name: string): Observable<OnboardingResponse> {
    return this.tenantApi.createFirstTenant({ name }).pipe(
      tap((res) => this.authStore.setActiveTenant(res.data.tenant.id)),
      switchMap((res) =>
        this.authApi.getMe().pipe(
          tap((me) => this.authStore.setUser(me.data)),
          // Conservar el resultado del onboarding como valor emitido
          switchMap(() => [res.data]),
        ),
      ),
    );
  }
}

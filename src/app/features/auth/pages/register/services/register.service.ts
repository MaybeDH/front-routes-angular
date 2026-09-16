import { inject, Injectable } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { AuthApiService } from '../../../services/auth-api.service';
import { TenantApiService } from '../../../services/tenant-api.service';
import { AuthStore } from '../../../../../store/auth.store';
import { OnboardingResponse, RegisterData } from '../../../../../models/user.model';
import { ApiSuccessResponse } from '../../../../../models/api-response.model';

@Injectable({ providedIn: 'root' })
export class RegisterService {
  private authApi = inject(AuthApiService);
  private tenantApi = inject(TenantApiService);
  private authStore = inject(AuthStore);

  /**
   * Paso 1 del registro: solicita el envío del código de verificación por correo.
   * No retorna tokens — el usuario aún no existe. El siguiente paso es la pantalla
   * de verificación (verify-registration).
   */
  registerAccount(data: RegisterData): Observable<ApiSuccessResponse<null>> {
    return this.authApi.register(data);
  }

  /**
   * Paso 3 (tras verificación): crea la primera empresa, fija el tenant activo
   * y refresca el usuario para obtener el rol de tenant (ADMIN).
   */
  createCompany(name: string): Observable<OnboardingResponse> {
    return this.tenantApi.createFirstTenant({ name }).pipe(
      tap((res) => this.authStore.setActiveTenant(res.data.tenant.id)),
      switchMap((res) =>
        this.authApi.getMe().pipe(
          tap((me) => this.authStore.setUser(me.data)),
          switchMap(() => [res.data]),
        ),
      ),
    );
  }
}

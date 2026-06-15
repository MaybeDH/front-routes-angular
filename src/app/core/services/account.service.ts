import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../features/auth/services/auth-api.service';
import { TenantApiService } from '../../features/auth/services/tenant-api.service';

/**
 * Orquesta las acciones multi-cuenta que necesitan red o navegación:
 * cambiar de cuenta, cambiar de tenant, agregar cuenta y cerrar sesión.
 *
 * Mantiene a AuthStore libre de dependencias HTTP/Router (solo estado local).
 *
 * Tras cambiar el contexto (cuenta o tenant) se hace una recarga completa
 * (window.location) para re-bootstrapear la app con la cuenta activa desde
 * localStorage: así sockets, NotificationStore y datos de cada feature quedan
 * coherentes con el nuevo contexto sin re-cablear todo en caliente.
 */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private authStore = inject(AuthStore);
  private authApi = inject(AuthApiService);
  private tenantApi = inject(TenantApiService);
  private router = inject(Router);

  /** Cambia a otra cuenta ya guardada, refresca su perfil y recarga la app. */
  switchAccount(userId: string): void {
    if (userId === this.authStore.activeAccountId()) return;
    this.authStore.switchActiveAccount(userId);
    // El token y tenant activos ya son los de la cuenta elegida.
    this.authApi.getMe().subscribe({
      next: (res) => {
        this.authStore.setUser(res.data);
        this.reloadCurrent();
      },
      error: () => this.reloadCurrent(),
    });
  }

  /** Cambia el tenant activo de la cuenta actual sin pasar por la pantalla de selección. */
  switchTenant(tenantId: string): void {
    if (tenantId === this.authStore.activeTenantId()) return;
    this.authStore.setActiveTenant(tenantId);
    // Refrescar el perfil para obtener el tenantRole del nuevo tenant.
    this.authApi.getMe().subscribe({
      next: (res) => {
        this.authStore.setUser(res.data);
        this.reloadCurrent();
      },
      error: () => this.reloadCurrent(),
    });
  }

  /** Inicia el flujo "agregar cuenta": va al login conservando las cuentas actuales. */
  addAccount(): void {
    this.authStore.beginAddAccount();
    this.router.navigate(['/auth/login'], { queryParams: { add: 1 } });
  }

  /** Carga y cachea los tenants de la cuenta activa para el selector. */
  loadActiveAccountTenants(): void {
    const userId = this.authStore.activeAccountId();
    if (!userId) return;
    this.tenantApi.getMyTenants().subscribe({
      next: (res) => this.authStore.setAccountTenants(userId, res.data),
      error: () => {
        /* no bloquear el selector si falla */
      },
    });
  }

  /** Cierra la cuenta activa; si quedan otras cambia a una, si no va al login. */
  logoutActive(): void {
    // Best-effort: revocar el refresh token de la cuenta activa en el backend.
    this.authApi.logout().subscribe({ next: () => {}, error: () => {} });
    const next = this.authStore.removeActiveAccount();
    // Si queda otra cuenta, recarga la ruta actual con ese contexto; si no, al login.
    if (next) this.reloadCurrent();
    else this.reload('/auth/login');
  }

  /** Cierra todas las cuentas. */
  logoutAll(): void {
    this.authApi.logout().subscribe({ next: () => {}, error: () => {} });
    this.authStore.clearAll();
    this.reload('/auth/login');
  }

  /** Recarga la ruta actual (mismo path/query) con el nuevo contexto activo. */
  private reloadCurrent(): void {
    if (typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.router.navigateByUrl(this.router.url);
    }
  }

  private reload(path: string): void {
    if (typeof window !== 'undefined') {
      window.location.assign(path);
    } else {
      this.router.navigateByUrl(path);
    }
  }
}

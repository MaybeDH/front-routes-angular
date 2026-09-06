import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../features/auth/services/auth-api.service';
import { TenantApiService } from '../../features/auth/services/tenant-api.service';
import { OfflineCachePurgeService } from '../offline/offline-cache-purge.service';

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
  private cachePurge = inject(OfflineCachePurgeService);

  /** Cambia a otra cuenta ya guardada, refresca su perfil y recarga la app. */
  switchAccount(userId: string): void {
    if (userId === this.authStore.activeAccountId()) return;
    this.authStore.switchActiveAccount(userId);
    // El token y tenant activos ya son los de la cuenta elegida.
    this.authApi.getMe().subscribe({
      next: (res) => {
        this.authStore.setUser(res.data);
        void this.reloadCurrent();
      },
      error: () => void this.reloadCurrent(),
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
        void this.reloadCurrent();
      },
      error: () => void this.reloadCurrent(),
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
    if (next) void this.reloadCurrent();
    else void this.reload('/auth/login');
  }

  /** Cierra todas las cuentas. */
  logoutAll(): void {
    this.authApi.logout().subscribe({ next: () => {}, error: () => {} });
    this.authStore.clearAll();
    void this.reload('/auth/login');
  }

  /**
   * Recarga la ruta actual (mismo path/query) con el nuevo contexto activo.
   *
   * Espera la purga de cache antes de navegar: al cambiar de identidad AuthStore
   * lanza el borrado de los stores atados al usuario, y `window.location` corta
   * las transacciones de IndexedDB en vuelo. Sin esta espera el borrado aborta a
   * medias y el cache del usuario anterior sobrevive a la recarga. Cuando no hay
   * purga pendiente resuelve de inmediato.
   */
  private async reloadCurrent(): Promise<void> {
    await this.cachePurge.settled();
    if (typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.router.navigateByUrl(this.router.url);
    }
  }

  private async reload(path: string): Promise<void> {
    await this.cachePurge.settled();
    if (typeof window !== 'undefined') {
      window.location.assign(path);
    } else {
      this.router.navigateByUrl(path);
    }
  }
}

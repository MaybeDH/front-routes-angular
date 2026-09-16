import { computed, inject, Injectable, signal } from '@angular/core';
import { User, AuthTokens, TenantRole, TenantSummary } from '../models/user.model';
import { AccountSummary, PENDING_ACCOUNT_ID, StoredAccount } from '../models/account.model';
import { StorageKey } from '../models/enums/storage-key.enum';
import { NotificationStore } from './notification.store';
import { AuthOfflineRepository } from '../core/offline/auth-offline.repository';
import { environment } from '../../environments/environment';
import { OfflineCachePurgeService } from '../core/offline/offline-cache-purge.service';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly notificationStore = inject(NotificationStore);
  private readonly authOfflineRepo = inject(AuthOfflineRepository);
  private readonly cachePurge = inject(OfflineCachePurgeService);

  // Estado: colección de cuentas + cuenta activa.
  private _accounts = signal<StoredAccount[]>(this.loadAccounts());
  private _activeAccountId = signal<string | null>(this.loadActiveAccountId());
  private _isLoading = signal<boolean>(false);
  /** Cuenta activa antes de iniciar un "agregar cuenta" (para poder cancelar). */
  private _previousActiveId: string | null = null;

  /** Cuenta actualmente activa (fuente de los selectores legacy). */
  private active = computed(
    () => this._accounts().find((a) => a.userId === this._activeAccountId()) ?? null,
  );

  // Selectores (misma firma que antes: derivan de la cuenta activa)
  user = computed<User | null>(() => this.active()?.user ?? null);
  accessToken = computed<string | null>(() => this.active()?.accessToken ?? null);
  refreshToken = computed<string | null>(() => this.active()?.refreshToken ?? null);
  activeTenantId = computed<string | null>(() => this.active()?.activeTenantId ?? null);
  isLoading = this._isLoading.asReadonly();

  // Selectores multi-cuenta
  activeAccountId = this._activeAccountId.asReadonly();
  accounts = computed<AccountSummary[]>(() =>
    this._accounts()
      .filter((a) => a.userId !== PENDING_ACCOUNT_ID)
      .map((a) => ({
        userId: a.userId,
        email: a.email,
        fullName: a.fullName,
        isActive: a.userId === this._activeAccountId(),
      })),
  );
  accountTenants = computed<TenantSummary[]>(() => this.active()?.tenants ?? []);
  hasMultipleAccounts = computed(() => this.accounts().length > 1);

  isAuthenticated = computed(() => !!this.accessToken() && !!this.user());
  hasActiveTenant = computed(() => !!this.activeTenantId());
  isSuperAdmin = computed(() => this.user()?.platformRole === 'superadmin');

  // Rol dentro del tenant activo (fuente única de verdad para gating de UI)
  tenantRole = computed<TenantRole | null>(() => this.user()?.tenantRole ?? null);
  isAdmin = computed(() => this.isSuperAdmin() || this.tenantRole() === 'admin');
  isCollaborator = computed(() => !this.isAdmin());

  userFullName = computed(() => {
    const user = this.user();
    return user ? `${user.fullName}` : '';
  });

  /** ¿El usuario tiene alguno de los roles indicados en el tenant activo? */
  hasRole(roles: TenantRole | TenantRole[]): boolean {
    const wanted = Array.isArray(roles) ? roles : [roles];
    if (wanted.includes('admin') && this.isAdmin()) return true;
    const role = this.tenantRole();
    return !!role && wanted.includes(role);
  }

  // ── Acciones de sesión (firmas legacy: usadas por login.service / tenant-select) ──

  /** Guarda tokens en la cuenta activa; si no hay activa, crea una provisional. */
  setTokens(tokens: AuthTokens): void {
    const id = this._activeAccountId();
    if (id) {
      this._accounts.update((list) =>
        list.map((a) =>
          a.userId === id
            ? { ...a, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }
            : a,
        ),
      );
    } else {
      const provisional: StoredAccount = {
        userId: PENDING_ACCOUNT_ID,
        email: '',
        fullName: '',
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        activeTenantId: null,
        tenants: [],
        user: null,
      };
      this._accounts.update((list) => [
        ...list.filter((a) => a.userId !== PENDING_ACCOUNT_ID),
        provisional,
      ]);
      this._activeAccountId.set(PENDING_ACCOUNT_ID);
    }
    this.persist();
  }

  /** Asigna la identidad real a la cuenta activa (consolida la provisional). */
  setUser(user: User): void {
    const id = this._activeAccountId();
    this._accounts.update((list) => {
      const current = list.find((a) => a.userId === id);
      const base: StoredAccount = current ?? {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        accessToken: '',
        refreshToken: '',
        activeTenantId: null,
        tenants: [],
        user: null,
      };
      const merged: StoredAccount = {
        ...base,
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        user,
      };
      // Quitar la provisional y cualquier duplicado del mismo usuario, luego añadir la fusionada.
      const rest = list.filter((a) => a.userId !== id && a.userId !== user.id);
      return [...rest, merged];
    });
    this._activeAccountId.set(user.id);
    this.persist();
  }

  /** Cambia el tenant activo de la cuenta activa. `null` lo limpia. */
  setActiveTenant(tenantId: string | null): void {
    const id = this._activeAccountId();
    if (!id) return;
    this._accounts.update((list) =>
      list.map((a) => (a.userId === id ? { ...a, activeTenantId: tenantId } : a)),
    );
    this.persist();
  }

  /**
   * Limpia el tenant activo de la cuenta activa. Se usa cuando el back
   * rechaza un request con 403 sobre un endpoint tenant-scoped: la
   * membresía del tenant activo fue revocada y el front debe forzar al
   * usuario al selector de tenants para elegir otro.
   */
  clearActiveTenant(): void {
    this.setActiveTenant(null);
  }

  /** Cachea la lista de tenants de una cuenta (para el switcher rápido). */
  setAccountTenants(userId: string, tenants: TenantSummary[]): void {
    this._accounts.update((list) => list.map((a) => (a.userId === userId ? { ...a, tenants } : a)));
    this.persist();
  }

  setLoading(loading: boolean): void {
    this._isLoading.set(loading);
  }

  // ── Acciones multi-cuenta ──

  /** Prepara una cuenta provisional activa para un nuevo login (conserva las demás). */
  beginAddAccount(): void {
    this._previousActiveId = this._activeAccountId();
    const provisional: StoredAccount = {
      userId: PENDING_ACCOUNT_ID,
      email: '',
      fullName: '',
      accessToken: '',
      refreshToken: '',
      activeTenantId: null,
      tenants: [],
      user: null,
    };
    this._accounts.update((list) => [
      ...list.filter((a) => a.userId !== PENDING_ACCOUNT_ID),
      provisional,
    ]);
    this._activeAccountId.set(PENDING_ACCOUNT_ID);
    this.persist();
  }

  /** ¿Hay un "agregar cuenta" en curso (cuenta provisional activa)? */
  isAddingAccount(): boolean {
    return this._activeAccountId() === PENDING_ACCOUNT_ID;
  }

  /** Cancela un "agregar cuenta": descarta la provisional y restaura la cuenta previa. */
  cancelAddAccount(): void {
    this._accounts.update((list) => list.filter((a) => a.userId !== PENDING_ACCOUNT_ID));
    const prev = this._previousActiveId;
    const exists = (id: string | null) => !!id && this._accounts().some((a) => a.userId === id);
    this._activeAccountId.set(exists(prev) ? prev : (this._accounts()[0]?.userId ?? null));
    this._previousActiveId = null;
    this.persist();
  }

  /** Cambia la cuenta activa a otra ya guardada. */
  switchActiveAccount(userId: string): void {
    if (!this._accounts().some((a) => a.userId === userId)) return;
    if (userId === this._activeAccountId()) return;
    this._activeAccountId.set(userId);
    this.notificationStore.reset();
    void this.cachePurge.purgeUserScoped();
    this.persist();
  }

  /** Elimina la cuenta activa. Devuelve el id de la siguiente cuenta activa (o null). */
  removeActiveAccount(): string | null {
    const id = this._activeAccountId();
    this._accounts.update((list) => list.filter((a) => a.userId !== id));
    const next = this._accounts().find((a) => a.userId !== PENDING_ACCOUNT_ID)?.userId ?? null;
    this._activeAccountId.set(next);
    this.notificationStore.reset();
    void this.cachePurge.purgeUserScoped();
    this.persist();
    return next;
  }

  /** Cierra todas las cuentas y limpia el almacenamiento. */
  clearAll(): void {
    this._accounts.set([]);
    this._activeAccountId.set(null);

    localStorage.removeItem(StorageKey.ACCOUNTS);
    localStorage.removeItem(StorageKey.ACTIVE_ACCOUNT_ID);
    localStorage.removeItem(StorageKey.ACCESS_TOKEN);
    localStorage.removeItem(StorageKey.REFRESH_TOKEN);
    localStorage.removeItem(StorageKey.USER);
    localStorage.removeItem(StorageKey.ACTIVE_TENANT_ID);

    void this.authOfflineRepo.clear();
    void this.cachePurge.purgeUserScoped();

    this.notificationStore.reset();
  }

  /** @deprecated Alias de clearAll() para llamadas legacy. */
  logout(): void {
    this.clearAll();
  }

  // ── Persistencia / migración ──

  private persist(): void {
    const real = this._accounts().filter((a) => a.userId !== PENDING_ACCOUNT_ID);
    // TODO(seguridad): refresh token en localStorage es XSS-readable, migrar a
    // IndexedDB (junto al access token en `syncIdentityToIDB`) o a cookie
    // httpOnly cuando el back lo soporte. Mantener el access token en IDB
    // pero el refresh acá es un riesgo real ante un XSS.
    localStorage.setItem(StorageKey.ACCOUNTS, JSON.stringify(real));

    const id = this._activeAccountId();
    if (id && id !== PENDING_ACCOUNT_ID) {
      localStorage.setItem(StorageKey.ACTIVE_ACCOUNT_ID, id);
    } else {
      localStorage.removeItem(StorageKey.ACTIVE_ACCOUNT_ID);
    }
    this.syncLegacyKeys();
    this.syncIdentityToIDB();
  }

  /**
   * Espeja la identidad activa completa a IndexedDB para el service worker.
   *
   * Va entera y en una sola escritura a proposito. Antes el token y el tenant
   * eran dos registros escritos por caminos distintos: `persist()` actualizaba
   * el tenant en cada cambio de cuenta, pero el token solo se reescribia al
   * hacer login. Cambiar de cuenta dejaba entonces el tenant de B con el token
   * de A, y el worker enviaba trabajo encolado con esa identidad partida. Un
   * unico registro hace que ese estado no se pueda ni representar.
   */
  private syncIdentityToIDB(): void {
    const acc = this.active();
    if (!acc || acc.userId === PENDING_ACCOUNT_ID || !acc.accessToken) {
      void this.authOfflineRepo.clear();
      return;
    }
    void this.authOfflineRepo.save({
      userId: acc.userId,
      tenantId: acc.activeTenantId,
      accessToken: acc.accessToken,
      apiBaseUrl: environment.baseUrl,
    });
  }

  /** Mantiene las claves antiguas espejando la cuenta activa (compatibilidad). */
  private syncLegacyKeys(): void {
    const acc = this.active();
    if (acc && acc.userId !== PENDING_ACCOUNT_ID) {
      localStorage.setItem(StorageKey.ACCESS_TOKEN, acc.accessToken);
      localStorage.setItem(StorageKey.REFRESH_TOKEN, acc.refreshToken);
      if (acc.user) localStorage.setItem(StorageKey.USER, JSON.stringify(acc.user));
      if (acc.activeTenantId) localStorage.setItem(StorageKey.ACTIVE_TENANT_ID, acc.activeTenantId);
    } else {
      localStorage.removeItem(StorageKey.ACCESS_TOKEN);
      localStorage.removeItem(StorageKey.REFRESH_TOKEN);
      localStorage.removeItem(StorageKey.USER);
      localStorage.removeItem(StorageKey.ACTIVE_TENANT_ID);
    }
  }

  private loadAccounts(): StoredAccount[] {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem(StorageKey.ACCOUNTS);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as StoredAccount[];
        if (Array.isArray(parsed)) return parsed.filter((a) => a.userId !== PENDING_ACCOUNT_ID);
      } catch {
        // cae a migración legacy
      }
    }
    return this.migrateLegacyAccount();
  }

  /** Construye una cuenta única a partir de las claves legacy (usuarios ya logueados). */
  private migrateLegacyAccount(): StoredAccount[] {
    if (typeof window === 'undefined') return [];
    const accessToken = localStorage.getItem(StorageKey.ACCESS_TOKEN);
    const refreshToken = localStorage.getItem(StorageKey.REFRESH_TOKEN);
    const userJson = localStorage.getItem(StorageKey.USER);
    if (!accessToken || !userJson) return [];
    try {
      const user = JSON.parse(userJson) as User;
      const account: StoredAccount = {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        accessToken,
        refreshToken: refreshToken ?? '',
        activeTenantId: localStorage.getItem(StorageKey.ACTIVE_TENANT_ID),
        tenants: [],
        user,
      };
      localStorage.setItem(StorageKey.ACCOUNTS, JSON.stringify([account]));
      localStorage.setItem(StorageKey.ACTIVE_ACCOUNT_ID, user.id);
      return [account];
    } catch {
      return [];
    }
  }

  private loadActiveAccountId(): string | null {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem(StorageKey.ACTIVE_ACCOUNT_ID);
    if (stored && this._accounts().some((a) => a.userId === stored)) return stored;
    return this._accounts().find((a) => a.userId !== PENDING_ACCOUNT_ID)?.userId ?? null;
  }
}

import { computed, Injectable, signal } from '@angular/core';
import { User, AuthTokens } from '../models/user.model';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'user',
  ACTIVE_TENANT_ID: 'active_tenant_id',
};

@Injectable({ providedIn: 'root' })
export class AuthStore {
  // State
  private _user = signal<User | null>(this.loadUser());
  private _accessToken = signal<string | null>(this.loadToken(STORAGE_KEYS.ACCESS_TOKEN));
  private _refreshToken = signal<string | null>(this.loadToken(STORAGE_KEYS.REFRESH_TOKEN));
  private _activeTenantId = signal<string | null>(this.loadToken(STORAGE_KEYS.ACTIVE_TENANT_ID));
  private _isLoading = signal<boolean>(false);

  // Selectors
  user = this._user.asReadonly();
  accessToken = this._accessToken.asReadonly();
  refreshToken = this._refreshToken.asReadonly();
  activeTenantId = this._activeTenantId.asReadonly();
  isLoading = this._isLoading.asReadonly();

  isAuthenticated = computed(() => !!this._accessToken() && !!this._user());
  hasActiveTenant = computed(() => !!this._activeTenantId());
  isSuperAdmin = computed(() => this._user()?.platformRole === 'superadmin');
  userFullName = computed(() => {
    const user = this._user();
    return user ? `${user.fullName}` : '';
  });
  
  // Actions
  setTokens(tokens: AuthTokens): void {
    this._accessToken.set(tokens.accessToken);
    this._refreshToken.set(tokens.refreshToken);

    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.accessToken);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refreshToken);
  }

  setUser(user: User): void {
    this._user.set(user);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  }
  
  setActiveTenant(tenantId: string): void {
    this._activeTenantId.set(tenantId);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TENANT_ID, tenantId);
  }

  setLoading(loading: boolean): void {
    this._isLoading.set(loading);
  }

  logout(): void {
    this._user.set(null);
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._activeTenantId.set(null);

    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_TENANT_ID);
  }
  
  // Helpers
  private loadToken(key: string): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(key);
  }
  
  private loadUser(): User | null {
    if (typeof window === 'undefined') return null;
    const userJson = localStorage.getItem(STORAGE_KEYS.USER);
    return userJson ? JSON.parse(userJson) : null;
  }
}
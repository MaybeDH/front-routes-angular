import { Injectable, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { User, AuthResponse } from '../models/user.model';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'user'
};

@Injectable({ providedIn: 'root' })
export class AuthStore {
  // State
  private _user = signal<User | null>(this.loadUser());
  private _accessToken = signal<string | null>(this.loadToken(STORAGE_KEYS.ACCESS_TOKEN));
  private _refreshToken = signal<string | null>(this.loadToken(STORAGE_KEYS.REFRESH_TOKEN));
  private _isLoading = signal<boolean>(false);
  
  // Selectors
  user = this._user.asReadonly();
  accessToken = this._accessToken.asReadonly();
  refreshToken = this._refreshToken.asReadonly();
  isLoading = this._isLoading.asReadonly();
  
  isAuthenticated = computed(() => !!this._accessToken() && !!this._user());
  isAdmin = computed(() => this._user()?.role === 'admin');
  isDriver = computed(() => this._user()?.role === 'driver');
  userFullName = computed(() => {
    const user = this._user();
    return user ? `${user.fullName}` : '';
  });
  
  constructor(private router: Router) {}
  
  // Actions
  setAuth(response: AuthResponse): void {
    this._user.set(response.user);
    this._accessToken.set(response.accessToken);
    this._refreshToken.set(response.refreshToken);
    
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, response.accessToken);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.refreshToken);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(response.user));
  }
  
  setTokens(accessToken: string, refreshToken: string): void {
    this._accessToken.set(accessToken);
    this._refreshToken.set(refreshToken);
    
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  }
  
  setLoading(loading: boolean): void {
    this._isLoading.set(loading);
  }
  
  logout(): void {
    this._user.set(null);
    this._accessToken.set(null);
    this._refreshToken.set(null);
    
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    
    this.router.navigate(['/auth/login']);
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
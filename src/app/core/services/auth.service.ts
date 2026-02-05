import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { AuthResponse, LoginCredentials, User } from '../../models/user.model';
import { AuthApiService } from '../../services/api/auth-api.service';
import { catchError, tap, throwError } from 'rxjs';
import { AuthStore } from '../../store/auth.store';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER: 'user'
};
type AuthStatus = 'checking' | 'authenticated' | 'not-authenticated';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _authStatus = signal<AuthStatus>(this.loadAuthStatus());
  private _user = signal<User | null>(this.loadUser());
  private _token = signal<string | null>(this.loadToken());

  private authStore = inject(AuthStore)
  private authApi = inject(AuthApiService)


  authStatus = computed<AuthStatus>(() => this._authStatus());
  user = computed(() => this._user());
  token = computed(() => this._token());
  isAuthenticated = computed(() => !!this._token());

  _ = effect(()=>{
 const token = this._token();
      const user = this._user();
      
      if (token && user) {
        localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
        
        // ✅ Sincronizar con AuthStore también
        this.authStore.setAuth({
          accessToken: token,
          refreshToken: this.loadRefreshToken() || "",
          user
        });
      }
    });

  login(credentials: LoginCredentials) {
    this._authStatus.set('checking');

    return this.authApi.login(credentials).pipe(
      tap(({ user, accessToken, refreshToken }) => {
        this._user.set(user);
        this._token.set(accessToken);
        // this._authStatus.set('authenticated');

        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      }),
      catchError((err) => {
        this.logout();
        return throwError(() => err);
      }),
    );
  }

  logout() {
    this._user.set(null);
    this._token.set(null);
    // this._authStatus.set('not-authenticated');
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    this.authStore.logout();
  }

  private loadToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }

  private loadRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  private loadUser(): User | null {
    if (typeof window === 'undefined') return null;
    const userJson = localStorage.getItem(STORAGE_KEYS.USER);
    return userJson ? JSON.parse(userJson) : null;
  }

  private loadAuthStatus(): AuthStatus {
    if (typeof window === 'undefined') return 'not-authenticated';
    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    return token ? 'authenticated' : 'not-authenticated';
  }
  private handleAuthSuccess({ accessToken, user }: AuthResponse) {
    this._user.set(user);
    this._authStatus.set('authenticated');
    this._token.set(accessToken);

    //localStorage.setItem('accesToken',accestoken)
  }

  private handleAuthError(error: any) {
    this.logout();
    return false;
  }
}

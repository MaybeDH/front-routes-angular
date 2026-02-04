import { computed, Injectable, signal } from '@angular/core';
import { AuthResponse, LoginCredentials, User } from '../../models/user.model';
import { AuthApiService } from '../../services/api/auth-api.service';
import { catchError, tap, throwError } from 'rxjs';

type AuthStatus = 'checking' | 'authenticated' | 'not-authenticated';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _authStatus = signal<AuthStatus>('not-authenticated');
  private _user = signal<User | null>(null);
  private _token = signal<string | null>(null);

  authStatus = computed<AuthStatus>(() => this._authStatus());
  user = computed(() => this._user());
  token = computed(() => this._token());

  constructor(private authApi: AuthApiService) {}

  login(credentials: LoginCredentials) {
    this._authStatus.set('checking');

    return this.authApi.login(credentials).pipe(
      tap(({ user, accessToken }) => {
        this._user.set(user);
        this._token.set(accessToken);
        this._authStatus.set('authenticated');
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
    this._authStatus.set('not-authenticated');
  }

  // checkAuthStatus() {
  //   // aquí luego usarás refresh / getMe
  // }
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

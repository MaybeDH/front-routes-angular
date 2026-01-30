import { computed, Injectable, signal } from '@angular/core';
import { LoginCredentials, User } from '../../models/user.model';
import { AuthApiService } from '../../services/api/auth-api.service';
import { catchError, tap, throwError } from 'rxjs';

type AuthStatus = 'checking' | 'authenticated' | 'not-authenticated';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _authStatus = signal<AuthStatus>('checking');
  private _user = signal<User | null>(null);
  private _token = signal<string | null>(null);

  // authStatus = computed<AuthStatus>(()=>{
  //     if (this._authStatus()=== 'checking') return 'checking';
  //     if(this._user()){
  //         return 'authenticated'
  //     }
  //     return 'not-authenticated'
  // });
  // user = computed(()=>this._user());
  // token = computed(this._token)
  authStatus = computed(() => this._authStatus());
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

  checkAuthStatus() {
    // aquí luego usarás refresh / getMe
  }
}

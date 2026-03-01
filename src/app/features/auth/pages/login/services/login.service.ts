import { inject, Injectable, signal } from '@angular/core';
import { AuthApiService } from '../../../services/auth-api.service';
import { AuthStore } from '../../../../../store/auth.store';
import { LoginCredentials, User } from '../../../../../models/user.model';
import { map, Observable, switchMap, tap } from 'rxjs';
import { ApiSuccessResponse } from '../../../../../models/api-response.model';

@Injectable({ providedIn: 'root' })
export class LoginService {
  private authApi = inject(AuthApiService);
  private authStore = inject(AuthStore);

  loading = signal(false);
  error = signal<string | null>(null);

  login(credentials: LoginCredentials): Observable<ApiSuccessResponse<User>> {
    this.loading.set(true);
    this.error.set(null);

    return this.authApi.login(credentials).pipe(
      map((response) => response.data),
      tap((tokens) => this.authStore.setTokens(tokens)),
      switchMap(() => this.authApi.getMe()),
      tap((user) => {
        this.authStore.setUser(user.data);
        this.loading.set(false);
      }),
    );
  }
}

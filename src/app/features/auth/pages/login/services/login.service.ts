import { inject, Injectable, signal } from '@angular/core';
import { AuthApiService } from '../../../services/auth-api.service';
import { AuthStore } from '../../../../../store/auth.store';
import { LoginCredentials } from '../../../../../models/user.model';
import { switchMap, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoginService {
  private authApi = inject(AuthApiService);
  private authStore = inject(AuthStore);

  loading = signal(false);
  error = signal<string | null>(null);

  login(credentials: LoginCredentials) {
    this.loading.set(true);
    this.error.set(null);

    return this.authApi.login(credentials).pipe(
      tap((tokens) => this.authStore.setTokens(tokens)),
      switchMap(() => this.authApi.getMe()),
      tap((user) => {
        this.authStore.setUser(user);
        this.loading.set(false);
      }),
    );
  }
}

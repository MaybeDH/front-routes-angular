import { Injectable, signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { AuthApiService } from '../../../services/api/auth-api.service';
import { Router } from '@angular/router';
import { LoginCredentials } from '../../../models/user.model';

@Injectable({ providedIn: 'root' })
export class loginService {
  loading = signal(false);

  error = signal<string | null>(null);
  constructor(
    private authService: AuthService,
    private router: Router,
  ) {}
  login(credentials: LoginCredentials) {
    this.loading.set(true);
    this.error.set(null);

    this.authService.login(credentials).subscribe({
      next: () => {
        this.router.navigate(['/dashboard']);
      },
      error: () => {
        this.error.set('Credenciales inválidas');
        this.loading.set(false);
      },
    });
  }
}

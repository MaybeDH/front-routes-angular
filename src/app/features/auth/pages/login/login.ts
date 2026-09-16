import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoginCredentials } from '../../../../models/user.model';
import { LoginService } from './services/login.service';
import { AuthStore } from '../../../../store/auth.store';
import { LucideAngularModule, Eye, EyeClosed, TriangleAlert } from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, RtButton, RtInput],
  templateUrl: './login.html',
})
export class Login {
  readonly Eye = Eye;
  readonly EyeClosed = EyeClosed;
  readonly TriangleAlert = TriangleAlert;

  private fb = inject(FormBuilder);
  private loginService = inject(LoginService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private authStore = inject(AuthStore);

  readonly isAddMode = signal(this.route.snapshot.queryParamMap.get('add') === '1');

  hasError = signal<string | false>(false);
  isPosting = signal(false);
  showPassword = signal(false);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  togglePasswordVisibility() {
    this.showPassword.update((value) => !value);
  }

  onSubmit() {
    if (this.loginForm.invalid) {
      Object.keys(this.loginForm.controls).forEach((key) => {
        this.loginForm.get(key)?.markAsTouched();
      });
      this.hasError.set('Por favor completa los campos correctamente');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.loginService.login(this.loginForm.value as LoginCredentials).subscribe({
      next: () => {
        this.isPosting.set(false);
        this.router.navigate(['/auth/tenant-select']);
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(err?.error?.message || 'Error al iniciar sesión. Intenta de nuevo.');
      },
    });
  }

  /** Cancela un "agregar cuenta": descarta la provisional y vuelve a la cuenta previa. */
  cancelAdd() {
    this.authStore.cancelAddAccount();
    if (this.authStore.activeAccountId()) {
      this.router.navigate(['/dashboard']);
    } else {
      this.isAddMode.set(false);
    }
  }
}

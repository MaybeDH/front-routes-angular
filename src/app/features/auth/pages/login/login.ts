import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { email } from '@angular/forms/signals';
import { Router, RouterOutlet } from '@angular/router';
import { loginService } from '../../services/login.servicce';
import { LoginCredentials } from '../../../../models/user.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
})
export class Login {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService)
  private router = inject(Router)

  hasError = signal<string|false>(false);
  isPosting = signal(false);
  showPassword = signal(false);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });
  togglePasswordVisibility() {
    this.showPassword.update(value => !value);
  }
  onSubmit() {
    if (this.loginForm.invalid) {
      Object.keys(this.loginForm.controls).forEach(key => {
        this.loginForm.get(key)?.markAsTouched();
      });
      this.hasError.set('Por favor completa los campos correctamente');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.authService.login(this.loginForm.value as LoginCredentials).subscribe({
      next: () => {
        this.isPosting.set(false);
        
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(
          err?.error?.message || 'Error al iniciar sesión. Intenta de nuevo.'
        );
      }
    });
    console.log(this.loginForm.value)
  }
}

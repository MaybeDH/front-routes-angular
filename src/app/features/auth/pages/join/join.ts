import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  Eye,
  EyeClosed,
  TriangleAlert,
  Building2,
  Ticket,
} from 'lucide-angular';
import { JoinService } from './services/join.service';
import { LoginCredentials, RegisterWithCodeData } from '../../../../models/user.model';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';

type JoinStep = 'code' | 'choose' | 'register' | 'login';

@Component({
  selector: 'app-join',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, RtButton, RtInput],
  templateUrl: './join.html',
})
export class Join {
  readonly Eye = Eye;
  readonly EyeClosed = EyeClosed;
  readonly TriangleAlert = TriangleAlert;
  readonly Building2 = Building2;
  readonly Ticket = Ticket;

  private fb = inject(FormBuilder);
  private joinService = inject(JoinService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  step = signal<JoinStep>('code');
  tenantName = signal<string>('');
  hasError = signal<string | false>(false);
  isPosting = signal(false);
  showPassword = signal(false);

  codeForm = this.fb.group({
    code: ['', [Validators.required, Validators.minLength(3)]],
  });

  registerForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(1)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  constructor() {
    const code = this.route.snapshot.queryParamMap.get('code');
    if (code) {
      this.codeForm.patchValue({ code: code.toUpperCase().trim() });
      this.validateCode();
    }
  }

  togglePasswordVisibility() {
    this.showPassword.update((value) => !value);
  }

  private get code(): string {
    return (this.codeForm.value.code ?? '').toUpperCase().trim();
  }

  validateCode() {
    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      this.hasError.set('Ingresa un código válido');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.joinService.validateCode(this.code).subscribe({
      next: (res) => {
        this.isPosting.set(false);
        this.tenantName.set(res.tenantName);
        this.step.set('choose');
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(err?.error?.message || 'Código inválido o empresa inactiva');
      },
    });
  }

  goToRegister() {
    this.hasError.set(false);
    this.step.set('register');
  }

  goToLogin() {
    this.hasError.set(false);
    this.step.set('login');
  }

  backToCode() {
    this.hasError.set(false);
    this.step.set('code');
  }

  submitRegister() {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.hasError.set('Por favor completa los campos correctamente');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    const data: RegisterWithCodeData = {
      code: this.code,
      ...(this.registerForm.value as Omit<RegisterWithCodeData, 'code'>),
    };

    this.joinService.registerWithCode(data).subscribe({
      next: () => {
        this.isPosting.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(err?.error?.message || 'No se pudo completar el registro. Intenta de nuevo.');
      },
    });
  }

  submitLogin() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.hasError.set('Por favor completa los campos correctamente');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.joinService.loginAndJoin(this.loginForm.value as LoginCredentials, this.code).subscribe({
      next: () => {
        this.isPosting.set(false);
        // Caso 4: ahora pertenece a más de una empresa → selector de tenant.
        this.router.navigate(['/auth/tenant-select']);
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(err?.error?.message || 'No se pudo iniciar sesión. Intenta de nuevo.');
      },
    });
  }
}

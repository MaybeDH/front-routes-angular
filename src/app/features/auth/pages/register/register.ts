import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideAngularModule, Eye, EyeClosed, TriangleAlert, Building2 } from 'lucide-angular';
import { RegisterService } from './services/register.service';
import { RegisterData } from '../../../../models/user.model';
import { AuthStore } from '../../../../store/auth.store';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, RtButton, RtInput],
  templateUrl: './register.html',
})
export class Register {
  readonly Eye = Eye;
  readonly EyeClosed = EyeClosed;
  readonly TriangleAlert = TriangleAlert;
  readonly Building2 = Building2;

  private fb = inject(FormBuilder);
  private registerService = inject(RegisterService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private authStore = inject(AuthStore);

  // 'account' = datos del usuario | 'company' = creación de la primera empresa
  step = signal<'account' | 'company'>('account');
  hasError = signal<string | false>(false);
  isPosting = signal(false);
  showPassword = signal(false);

  accountForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(1)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  companyForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
  });

  constructor() {
    // Si el usuario llega aquí tras verificar su correo (navigate desde verify-registration),
    // ya está autenticado y debe ir directo al paso de empresa.
    if (
      this.route.snapshot.queryParamMap.get('step') === 'company' &&
      this.authStore.isAuthenticated()
    ) {
      this.step.set('company');
    }
  }

  togglePasswordVisibility() {
    this.showPassword.update((value) => !value);
  }

  submitAccount() {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      this.hasError.set('Por favor completa los campos correctamente');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    const email = this.accountForm.value.email as string;

    this.registerService.registerAccount(this.accountForm.value as RegisterData).subscribe({
      next: () => {
        this.isPosting.set(false);
        this.router.navigate(['/auth/verify-registration'], { state: { email } });
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(err?.error?.message || 'No se pudo crear la cuenta. Intenta de nuevo.');
      },
    });
  }

  submitCompany() {
    if (this.companyForm.invalid) {
      this.companyForm.markAllAsTouched();
      this.hasError.set('Ingresa el nombre de tu empresa');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.registerService.createCompany(this.companyForm.value.name as string).subscribe({
      next: () => {
        this.isPosting.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(err?.error?.message || 'No se pudo crear la empresa. Intenta de nuevo.');
      },
    });
  }
}

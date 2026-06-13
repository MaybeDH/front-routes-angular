import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  Eye,
  EyeClosed,
  TriangleAlert,
  CircleCheckBig,
} from 'lucide-angular';
import { AuthApiService } from '../../services/auth-api.service';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, RtButton, RtInput],
  templateUrl: './reset-password.html',
})
export class ResetPassword {
  readonly Eye = Eye;
  readonly EyeClosed = EyeClosed;
  readonly TriangleAlert = TriangleAlert;
  readonly CircleCheckBig = CircleCheckBig;

  private fb = inject(FormBuilder);
  private authApi = inject(AuthApiService);
  private route = inject(ActivatedRoute);

  private token = this.route.snapshot.queryParamMap.get('token') ?? '';
  hasToken = signal(!!this.token);

  isPosting = signal(false);
  done = signal(false);
  showPassword = signal(false);
  hasError = signal<string | false>(false);

  form = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirm: ['', [Validators.required]],
    },
    { validators: [this.passwordsMatch] },
  );

  private passwordsMatch(group: AbstractControl) {
    const pwd = group.get('password')?.value;
    const confirm = group.get('confirm')?.value;
    return pwd === confirm ? null : { mismatch: true };
  }

  togglePasswordVisibility() {
    this.showPassword.update((value) => !value);
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.hasError.set('Revisa los campos: las contraseñas deben coincidir');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.authApi.resetPassword(this.token, this.form.value.password as string).subscribe({
      next: () => {
        this.isPosting.set(false);
        this.done.set(true);
      },
      error: (err) => {
        this.isPosting.set(false);
        this.hasError.set(
          err?.error?.message || 'El enlace es inválido o ha expirado. Solicita uno nuevo.',
        );
      },
    });
  }
}

import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, MailCheck, TriangleAlert } from 'lucide-angular';
import { AuthApiService } from '../../services/auth-api.service';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, RtButton, RtInput],
  templateUrl: './forgot-password.html',
})
export class ForgotPassword {
  readonly MailCheck = MailCheck;
  readonly TriangleAlert = TriangleAlert;

  private fb = inject(FormBuilder);
  private authApi = inject(AuthApiService);

  isPosting = signal(false);
  submitted = signal(false);
  hasError = signal<string | false>(false);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.hasError.set('Ingresa un correo válido');
      return;
    }
    this.hasError.set(false);
    this.isPosting.set(true);

    this.authApi.forgotPassword(this.form.value.email as string).subscribe({
      next: () => {
        this.isPosting.set(false);
        this.submitted.set(true);
      },
      error: () => {
        // Respuesta genérica: tratamos cualquier error como éxito para no filtrar correos.
        this.isPosting.set(false);
        this.submitted.set(true);
      },
    });
  }
}

import { Component, inject, OnDestroy, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { switchMap, tap } from 'rxjs';
import { LucideAngularModule, MailCheck, TriangleAlert, RefreshCw } from 'lucide-angular';
import { AuthApiService } from '../../services/auth-api.service';
import { AuthStore } from '../../../../store/auth.store';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';

@Component({
  selector: 'app-verify-registration',
  imports: [RouterLink, LucideAngularModule, RtButton, RtInput, ReactiveFormsModule],
  templateUrl: './verify-registration.html',
})
export class VerifyRegistration implements OnDestroy {
  readonly MailCheck = MailCheck;
  readonly TriangleAlert = TriangleAlert;
  readonly RefreshCw = RefreshCw;

  private router = inject(Router);
  private authApi = inject(AuthApiService);
  private authStore = inject(AuthStore);
  private fb = inject(FormBuilder);

  /** Correo al que se envió el código — viene del estado de navegación. */
  readonly email: string;

  isPosting = signal(false);
  isResending = signal(false);
  hasError = signal<string | false>(false);
  /** Segundos restantes del cooldown de reenvío. 0 = botón habilitado. */
  cooldownSeconds = signal(0);

  form = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  private cooldownInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.email = (nav?.extras?.state?.['email'] as string) ?? '';

    if (!this.email) {
      // Sin email en el estado de navegación: el usuario llegó directamente a esta
      // URL (ej. recargó la página). Redirige al registro.
      this.router.navigate(['/auth/register']);
    } else {
      // El registro acaba de enviar un código: arranca el cooldown visual.
      this.startCooldown();
    }
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.hasError.set('Ingresa el código de 6 dígitos');
      return;
    }

    this.hasError.set(false);
    this.isPosting.set(true);

    const code = this.form.value.code as string;

    this.authApi
      .verifyRegistration(this.email, code)
      .pipe(
        tap((res) => this.authStore.setTokens(res.data.tokens)),
        switchMap(() => this.authApi.getMe()),
      )
      .subscribe({
        next: (me) => {
          this.authStore.setUser(me.data);
          // isPosting se mantiene en true: navegamos inmediatamente.
          this.router.navigate(['/auth/register'], { queryParams: { step: 'company' } });
        },
        error: (err) => {
          this.isPosting.set(false);
          this.hasError.set(err?.error?.message || 'Código incorrecto o expirado');
        },
      });
  }

  resend() {
    if (this.cooldownSeconds() > 0 || this.isResending()) return;

    this.isResending.set(true);
    this.hasError.set(false);

    this.authApi.resendVerification(this.email).subscribe({
      next: () => {
        this.isResending.set(false);
        this.startCooldown();
      },
      error: (err) => {
        this.isResending.set(false);
        this.hasError.set(err?.error?.message || 'No se pudo reenviar el código');
      },
    });
  }

  private startCooldown() {
    this.cooldownSeconds.set(60);
    if (this.cooldownInterval) clearInterval(this.cooldownInterval);
    this.cooldownInterval = setInterval(() => {
      this.cooldownSeconds.update((s) => {
        if (s <= 1) {
          clearInterval(this.cooldownInterval!);
          this.cooldownInterval = null;
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }

  ngOnDestroy() {
    if (this.cooldownInterval) clearInterval(this.cooldownInterval);
  }
}

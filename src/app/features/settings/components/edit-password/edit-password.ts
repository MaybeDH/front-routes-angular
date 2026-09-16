import { Component, signal, computed, inject, output } from '@angular/core';
import { OfflineDisabled } from '../../../../core/offline/offline-disabled.directive';
import { FormsModule } from '@angular/forms';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { UserSettingsService } from '../../service/user-settings.service';
import { Check, Circle, CircleCheck, Eye, EyeOff, LockKeyhole, LucideAngularModule, ShieldCheck, X } from 'lucide-angular';

interface PasswordRequirement {
  label: string;
  met: boolean;
}

@Component({
  selector: 'app-edit-password',
  imports: [OfflineDisabled, FormsModule, RtButton, RtInput, RtCard, LucideAngularModule], // ✅ sin CommonModule
  templateUrl: './edit-password.html',
})
export class EditPassword {
  // Iconos
  protected readonly LockKeyhole = LockKeyhole;
  protected readonly Eye = Eye;
  protected readonly EyeOff = EyeOff;
  protected readonly ShieldCheck = ShieldCheck;
  protected readonly Circle = Circle;
  protected readonly CircleCheck = CircleCheck;
  protected readonly X = X;
  protected readonly Check = Check;

  // Servicio
  protected readonly userTenantService = inject(UserSettingsService);

  // Signals de formulario
  currentPassword = signal('');
  newPassword = signal('');
  confirmPassword = signal('');

  showCurrent = signal(false);
  showNew = signal(false);
  showConfirm = signal(false);

  // Signals de estado UI — todos juntos
  isSaving = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  cancelled = output<void>();
  saved = output<void>();

  // Computeds
  requirements = computed<PasswordRequirement[]>(() => {
    const p = this.newPassword();
    return [
      { label: 'Al menos 8 caracteres', met: p.length >= 8 },
      { label: 'Una letra mayúscula',   met: /[A-Z]/.test(p) },
      { label: 'Un número',             met: /[0-9]/.test(p) },
      { label: 'Un carácter especial',  met: /[^A-Za-z0-9]/.test(p) },
    ];
  });

  passwordsMatch = computed(() =>
    this.newPassword().length > 0 && this.newPassword() === this.confirmPassword(),
  );

  allMet = computed(() => this.requirements().every((r) => r.met));

  canSubmit = computed(() =>
    this.currentPassword().length > 0 && this.allMet() && this.passwordsMatch(),
  );

  strength = computed(() => {
    const met = this.requirements().filter((r) => r.met).length;
    if (met <= 1) return 'weak';
    if (met <= 2) return 'fair';
    if (met <= 3) return 'good';
    return 'strong';
  });

  strengthLabel: Record<string, string> = {
    weak: 'Débil', fair: 'Regular', good: 'Buena', strong: 'Fuerte',
  };

  // Métodos
  onCancel(): void {
    this.currentPassword.set('');
    this.newPassword.set('');
    this.confirmPassword.set('');
    this.cancelled.emit();
  }

  onSubmit(): void {
    if (!this.canSubmit() || this.isSaving()) return;

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.userTenantService
      .changePassword(this.currentPassword(), this.newPassword())
      .subscribe({
        next: () => {
          this.successMessage.set('Contraseña actualizada correctamente.');
          this.isSaving.set(false);
          this.onCancel(); // limpia campos
          this.saved.emit(); // ✅ avisa al padre para que oculte el form
        },
        error: (err: unknown) => {
          this.errorMessage.set('Contraseña actual incorrecta o error del servidor.');
          this.isSaving.set(false);
          console.error(err);
        },
      });
  }
}
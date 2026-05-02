import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RtButton } from "../../../../shared/components/rt-button/rt-button";
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { RtCard } from "../../../../shared/components/rt-card/rt-card";
interface PasswordRequirement {
  label: string;
  met: boolean;
}

@Component({
  selector: 'app-edit-password',
    imports: [CommonModule, FormsModule, RtButton, RtInput, RtCard],
  templateUrl: './edit-password.html',
})
export class EditPassword {
currentPassword = signal('');
  newPassword     = signal('');
  confirmPassword = signal('');
 
  showCurrent = signal(false);
  showNew     = signal(false);
  showConfirm = signal(false);
 
  requirements = computed<PasswordRequirement[]>(() => {
    const p = this.newPassword();
    return [
      { label: 'Al menos 8 caracteres',       met: p.length >= 8 },
      { label: 'Una letra mayúscula',          met: /[A-Z]/.test(p) },
      { label: 'Un número',                    met: /[0-9]/.test(p) },
      { label: 'Un carácter especial',         met: /[^A-Za-z0-9]/.test(p) },
    ];
  });
 
  passwordsMatch = computed(() =>
    this.newPassword().length > 0 &&
    this.newPassword() === this.confirmPassword()
  );
 
  allMet = computed(() => this.requirements().every(r => r.met));
 
  canSubmit = computed(() =>
    this.currentPassword().length > 0 &&
    this.allMet() &&
    this.passwordsMatch()
  );
 
  strength = computed(() => {
    const met = this.requirements().filter(r => r.met).length;
    if (met <= 1) return 'weak';
    if (met <= 2) return 'fair';
    if (met <= 3) return 'good';
    return 'strong';
  });
 
  strengthLabel: Record<string, string> = {
    weak: 'Débil', fair: 'Regular', good: 'Buena', strong: 'Fuerte',
  };
 
  onCancel(): void {
    this.currentPassword.set('');
    this.newPassword.set('');
    this.confirmPassword.set('');
  }
 
  onSubmit(): void {
    if (!this.canSubmit()) return;
    console.log('Updating password…');
  }
 }

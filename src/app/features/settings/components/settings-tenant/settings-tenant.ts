import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAvatar } from '../../../../shared/components/rt-avatar/rt-avatar';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { RtTooltipDirective } from '../../../../shared/components/rt-tooltip/rt-tooltip.directive';
import { Ban, CircleCheckBig, Trash2, UserPlus, LucideAngularModule } from 'lucide-angular';
export type Role = 'Admin' | 'Colaborador';
export type Status = 'Activo' | 'Inactivo';

export interface Collaborator {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: Status;
  initials: string;
  avatarBg: string;
  avatarText: string;
}

@Component({
  selector: 'app-settings-tenant',
  imports: [RtAlert, RtButton, RtBadge, RtAvatar, RtCard, RtInput, RtTooltipDirective, LucideAngularModule],
  templateUrl: './settings-tenant.html',
})
export class SettingsTenant {
  inviteEmail = signal('');
  emailError = signal('');

  protected readonly Trash2 = Trash2;
  protected readonly UserPlus = UserPlus;
  protected readonly Ban = Ban;
  protected readonly CircleCheckBig = CircleCheckBig;

  collaborators = signal<Collaborator[]>([
    {
      id: 1,
      name: 'Carlos Cortés',
      email: 'carlos.c@logistics.com',
      role: 'Admin',
      status: 'Activo',
      initials: 'CC',
      avatarBg: 'bg-amber-400',
      avatarText: 'text-amber-900',
    },
    {
      id: 2,
      name: 'María Rodríguez',
      email: 'm.rodriguez@logistics.com',
      role: 'Colaborador',
      status: 'Activo',
      initials: 'MR',
      avatarBg: 'bg-slate-400',
      avatarText: 'text-slate-900',
    },
    {
      id: 3,
      name: 'Juan López',
      email: 'j.lopez@logistics.com',
      role: 'Colaborador',
      status: 'Inactivo',
      initials: 'JL',
      avatarBg: 'bg-slate-300',
      avatarText: 'text-slate-700',
    },
  ]);

  private avatarPalette = [
    { bg: 'bg-blue-400', text: 'text-blue-900' },
    { bg: 'bg-emerald-400', text: 'text-emerald-900' },
    { bg: 'bg-violet-400', text: 'text-violet-900' },
    { bg: 'bg-rose-400', text: 'text-rose-900' },
    { bg: 'bg-cyan-400', text: 'text-cyan-900' },
    { bg: 'bg-orange-400', text: 'text-orange-900' },
  ];

  addCollaborator(): void {
    const email = this.inviteEmail().trim();
    this.emailError.set('');

    if (!email) {
      this.emailError.set('Ingresa un correo electrónico.');
      return;
    }
    if (!this.isValidEmail(email)) {
      this.emailError.set('El correo no tiene un formato válido.');
      return;
    }
    if (this.collaborators().some((c) => c.email === email)) {
      this.emailError.set('Este correo ya está registrado.');
      return;
    }

    const nameParts = email.split('@')[0].split(/[._-]/);
    const name = nameParts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
    const initials = nameParts
      .map((p) => p.charAt(0).toUpperCase())
      .join('')
      .slice(0, 2);

    const palette = this.avatarPalette[this.collaborators().length % this.avatarPalette.length];

    this.collaborators.update((list) => [
      ...list,
      {
        id: Date.now(),
        name,
        email,
        role: 'Colaborador',
        status: 'Activo',
        initials,
        avatarBg: palette.bg,
        avatarText: palette.text,
      },
    ]);

    this.inviteEmail.set('');
  }

  toggleStatus(id: number): void {
    this.collaborators.update((list) =>
      list.map((c) =>
        c.id === id ? { ...c, status: c.status === 'Activo' ? 'Inactivo' : 'Activo' } : c,
      ),
    );
  }

  removeCollaborator(id: number): void {
    this.collaborators.update((list) => list.filter((c) => c.id !== id));
  }

  isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}

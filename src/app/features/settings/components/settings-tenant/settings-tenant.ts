import { Component, inject, signal } from '@angular/core';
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
import { rxResource } from '@angular/core/rxjs-interop';
import { UserService } from '../../../tenant/service/user.service';
import { map } from 'rxjs';
import { Collaborator } from '../../../tenant/interfaces/collaborators.interface';
import { TenantService } from '../../service/tenant.service';

@Component({
  selector: 'app-settings-tenant',
  imports: [
    RtAlert,
    RtButton,
    RtBadge,
    RtAvatar,
    RtCard,
    RtTooltipDirective,
    LucideAngularModule,
    CommonModule,
  ],
  templateUrl: './settings-tenant.html',
})
export class SettingsTenant {
  inviteEmail = signal('');
  emailError = signal<string | null>(null);
  isAdding = signal(false);

  protected readonly Trash2 = Trash2;
  protected readonly UserPlus = UserPlus;
  protected readonly Ban = Ban;
  protected readonly CircleCheckBig = CircleCheckBig;

  private usersService = inject(UserService);
  private tenantService = inject(TenantService);

  protected collaboratorsResource = rxResource<Collaborator[], void>({
    stream: () => this.usersService.getCollaborators().pipe(map((resp) => resp.data)),
  });

  addCollaborator(): void {
    const email = this.inviteEmail().trim();
    this.emailError.set(null);

    if (!email) {
      this.emailError.set('Ingresa un correo electrónico.');
      return;
    }
    if (!this.isValidEmail(email)) {
      this.emailError.set('El correo no tiene un formato válido.');
      return;
    }

    this.isAdding.set(true);

    this.tenantService.addCollaborator(email).subscribe({
      next: (res) => {
        this.inviteEmail.set('');
        this.isAdding.set(false);
      },
      error: (err: unknown) => {
        this.emailError.set('No se pudo agregar el colaborador.');
        this.isAdding.set(false);
        console.error(err);
      },
    });
  }

  toggleStatus(userTenantId: string, currentStatus?: boolean): void {
    this.tenantService.updateCollaboratorStatus(userTenantId, !currentStatus).subscribe({
      next: () => {
        this.collaboratorsResource.update((list) =>
          list?.map((c) =>
            c.userTenantId === userTenantId ? { ...c, status: !currentStatus } : c,
          ),
        );
      },
      error: (err: unknown) => console.error(err),
    });
  }

  removeCollaborator(userTenantId: string): void {
    this.tenantService.deleteCollaborator(userTenantId).subscribe({
      next: () => {
        this.collaboratorsResource.update((list) =>
          list?.filter((c) => c.userTenantId !== userTenantId),
        );
      },
      error: (err: unknown) => console.error(err),
    });
  }

  isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAvatar } from '../../../../shared/components/rt-avatar/rt-avatar';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { RtTooltipDirective } from '../../../../shared/components/rt-tooltip/rt-tooltip.directive';
import {
  Ban,
  CircleCheckBig,
  Trash2,
  UserPlus,
  RefreshCw,
  Copy,
  MessageCircle,
  Ticket,
  LucideAngularModule,
} from 'lucide-angular';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { UserService } from '../../../tenant/service/user.service';
import { map } from 'rxjs';
import { Collaborator } from '../../../tenant/interfaces/collaborators.interface';
import { TenantService } from '../../service/tenant.service';
import { AuthStore } from '../../../../store/auth.store';
import { DialogStackService } from '../../../../shared/overlay';
import { JoinByCodeResult } from '../../../../models/user.model';
import { JoinTenantDialog } from '../join-tenant-dialog/join-tenant-dialog';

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
  inviteSuccess = signal<string | null>(null);
  isAdding = signal(false);

  protected readonly Trash2 = Trash2;
  protected readonly UserPlus = UserPlus;
  protected readonly Ban = Ban;
  protected readonly CircleCheckBig = CircleCheckBig;
  protected readonly RefreshCw = RefreshCw;
  protected readonly Copy = Copy;
  protected readonly MessageCircle = MessageCircle;
  protected readonly Ticket = Ticket;

  private usersService = inject(UserService);
  private tenantService = inject(TenantService);
  private authStore = inject(AuthStore);
  private router = inject(Router);
  private dialogStack = inject(DialogStackService);

  invitationCode = signal<string | null>(null);
  isRegenerating = signal(false);
  confirmRegen = signal(false);
  copied = signal(false);
  codeError = signal<string | null>(null);
  joinSuccess = signal<string | null>(null);

  protected readonly isAdmin = computed(() => this.authStore.user()?.tenantRole === 'admin');

  protected collaboratorsResource = rxResource<Collaborator[], void>({
    stream: () => this.usersService.getMembers().pipe(map((resp) => resp)),
  });

  /** Etiqueta legible del rol de tenant. */
  roleLabel(role?: string): string {
    return role === 'admin' ? 'Administrador' : 'Colaborador';
  }

  /** Color del badge según el rol. */
  roleVariant(role?: string): 'accent' | 'secondary' {
    return role === 'admin' ? 'accent' : 'secondary';
  }

  isAdminRole(role?: string): boolean {
    return role === 'admin';
  }

  constructor() {
    this.tenantService.getInvitationCode().subscribe({
      next: (res) => this.invitationCode.set(res.data.invitationCode),
      error: () => this.codeError.set('No se pudo cargar el código de invitación.'),
    });
  }

  copyCode(): void {
    const code = this.invitationCode();
    if (!code) return;
    navigator.clipboard?.writeText(code).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }

  /** Construye el enlace absoluto de unión (router + origin) para el código actual. */
  private buildJoinUrl(code: string): string {
    const tree = this.router.createUrlTree(['/auth/join'], { queryParams: { code } });
    return `${window.location.origin}${this.router.serializeUrl(tree)}`;
  }

  /** Comparte el enlace de invitación por WhatsApp. */
  shareWhatsApp(): void {
    const code = this.invitationCode();
    if (!code) return;
    const url = this.buildJoinUrl(code);
    const text = `Únete a nuestra empresa en True Routes con este enlace: ${url} (código: ${code})`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  /** Abre el flujo (stack de 2 diálogos) para unirse a otra empresa con código. */
  openJoinDialog(): void {
    this.joinSuccess.set(null);
    this.dialogStack
      .open<void, JoinByCodeResult>(JoinTenantDialog, {
        title: 'Unirme a otra empresa',
        size: 'sm',
      })
      .onClose((result) => {
        if (result) {
          this.joinSuccess.set(
            `${result.message}. Cámbiala desde el selector de organización.`,
          );
        }
      });
  }

  regenerateCode(): void {
    this.isRegenerating.set(true);
    this.codeError.set(null);
    this.tenantService.regenerateInvitationCode().subscribe({
      next: (res) => {
        this.invitationCode.set(res.data.invitationCode);
        this.isRegenerating.set(false);
        this.confirmRegen.set(false);
      },
      error: (err: unknown) => {
        this.codeError.set('No se pudo regenerar el código.');
        this.isRegenerating.set(false);
        this.confirmRegen.set(false);
        console.error(err);
      },
    });
  }

  addCollaborator(): void {
    const email = this.inviteEmail().trim();
    this.emailError.set(null);
    this.inviteSuccess.set(null);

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
        this.inviteSuccess.set(
          res.data?.emailSent === false
            ? 'Colaborador agregado, pero no se pudo enviar el correo de invitación.'
            : 'Colaborador agregado. Se le envió una invitación por correo.',
        );
        this.collaboratorsResource.reload();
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

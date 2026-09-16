import { Component, signal, inject } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AuthStore } from '../../../../store/auth.store';
import { HasRoleDirective } from '../../../../shared/directives/has-role.directive';
import { AdminDashboard } from '../admin-dashboard/admin-dashboard';
import { ColabDashboard } from '../colab-dashboard/colab-dashboard';

@Component({
  selector: 'app-dashboard',
  imports: [LucideAngularModule, HasRoleDirective, ColabDashboard, AdminDashboard],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly authStore = inject(AuthStore);

  /** Solo los admins (o superadmin) ven los tabs y la vista de administrador. */
  protected readonly isAdmin = this.authStore.isAdmin;

  // ── UI state ──────────────────────────────────────────────────────────────
  // Admin arranca en su vista; el colaborador solo tiene su propia vista.
  activeTab = signal<'collaborator' | 'admin'>(this.isAdmin() ? 'admin' : 'collaborator');
}

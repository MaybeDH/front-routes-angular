import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TenantApiService } from '../../services/tenant-api.service';
import { AuthApiService } from '../../services/auth-api.service';
import { AuthStore } from '../../../../store/auth.store';
import { AccountService } from '../../../../core/services/account.service';
import { TenantSummary } from '../../../../models/user.model';
import { LucideAngularModule, Building2, TriangleAlert, LogOut } from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';

@Component({
  selector: 'app-tenant-select',
  imports: [LucideAngularModule, RtButton],
  templateUrl: './tenant-select.html',
})
export class TenantSelect implements OnInit {
  readonly Building2 = Building2;
  readonly TriangleAlert = TriangleAlert;
  readonly LogOut = LogOut;

  private tenantApi = inject(TenantApiService);
  private authApi = inject(AuthApiService);
  private authStore = inject(AuthStore);
  private accountService = inject(AccountService);
  private router = inject(Router);

  tenants = signal<TenantSummary[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);

  ngOnInit(): void {
    this.tenantApi.getMyTenants().subscribe({
      next: (res) => {
        const accountId = this.authStore.activeAccountId();
        if (accountId) this.authStore.setAccountTenants(accountId, res.data);

        const hasSingleTenant = res.data.length === 1;
        if (hasSingleTenant) {
          this.selectTenant(res.data[0].id);
          return;
        }
        this.tenants.set(res.data);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las organizaciones. Intenta de nuevo.');
        this.isLoading.set(false);
      },
    });
  }

  selectTenant(tenantId: string): void {
    this.authStore.setActiveTenant(tenantId);
    this.isLoading.set(true);
    this.authApi.getMe().subscribe({
      next: (res) => {
        this.authStore.setUser(res.data);
        this.router.navigate(['/dashboard']);
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set('No se pudo cargar tu perfil para esta organización. Intenta de nuevo.');
      },
    });
  }

  logout(): void {
    this.accountService.logoutActive();
  }
}

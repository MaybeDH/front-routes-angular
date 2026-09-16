import { Component, computed, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import {
  LucideAngularModule,
  Building2,
  Check,
  ChevronsUpDown,
  LogOut,
  UserPlus,
  Users,
} from 'lucide-angular';
import { AuthStore } from '../../../../store/auth.store';
import { AccountService } from '../../../../core/services/account.service';
import { SidebarService } from '../sidebar/sidebar.service';

@Component({
  selector: 'app-account-switcher',
  imports: [LucideAngularModule],
  templateUrl: './account-switcher.html',
  styleUrl: './account-switcher.css',
})
export class AccountSwitcher {
  private authStore = inject(AuthStore);
  private accountService = inject(AccountService);
  protected sidebarService = inject(SidebarService);

  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');

  readonly Building2 = Building2;
  readonly Check = Check;
  readonly ChevronsUpDown = ChevronsUpDown;
  readonly LogOut = LogOut;
  readonly UserPlus = UserPlus;
  readonly Users = Users;

  private readonly _isOpen = signal(false);
  readonly isOpen = this._isOpen.asReadonly();

  readonly user = this.authStore.user;
  readonly accounts = this.authStore.accounts;
  readonly hasMultipleAccounts = this.authStore.hasMultipleAccounts;
  readonly tenants = this.authStore.accountTenants;
  readonly activeTenantId = this.authStore.activeTenantId;

  /** Otras cuentas distintas de la activa. */
  readonly otherAccounts = computed(() => this.accounts().filter((a) => !a.isActive));

  /** Nombre del tenant activo (si está cacheado). */
  readonly activeTenantName = computed(() => {
    const id = this.activeTenantId();
    return this.tenants().find((t) => t.id === id)?.name ?? '';
  });

  /** Iniciales para el avatar. */
  readonly initials = computed(() => this.toInitials(this.user()?.fullName ?? ''));

  toInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  toggle(): void {
    this._isOpen.update((v) => !v);
    if (this._isOpen()) {
      // Asegura que el listado de tenants del switcher esté disponible.
      this.accountService.loadActiveAccountTenants();
    }
  }

  switchAccount(userId: string): void {
    this._isOpen.set(false);
    this.accountService.switchAccount(userId);
  }

  switchTenant(tenantId: string): void {
    this._isOpen.set(false);
    this.accountService.switchTenant(tenantId);
  }

  addAccount(): void {
    this._isOpen.set(false);
    this.accountService.addAccount();
  }

  logoutActive(): void {
    this._isOpen.set(false);
    this.accountService.logoutActive();
  }

  logoutAll(): void {
    this._isOpen.set(false);
    this.accountService.logoutAll();
  }

  @HostListener('document:mousedown', ['$event.target'])
  onDocumentMouseDown(target: EventTarget | null): void {
    if (!this._isOpen()) return;
    const root = this.container().nativeElement;
    if (target instanceof Node && !root.contains(target)) {
      this._isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this._isOpen.set(false);
  }
}

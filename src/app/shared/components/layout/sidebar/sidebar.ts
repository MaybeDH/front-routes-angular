import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';
import { LucideAngularModule, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-angular';
import { RtButton } from '../../rt-button/rt-button';
import { RtTooltipDirective } from '../../rt-tooltip/rt-tooltip.directive';
import { MENU_ITEMS } from './menu-data';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideAngularModule, RtButton, RtTooltipDirective],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css'],
})
export class Sidebar {
  private authStore = inject(AuthStore);
  private router = inject(Router);

  readonly LogOut = LogOut;
  readonly PanelLeftClose = PanelLeftClose;
  readonly PanelLeftOpen = PanelLeftOpen;

  readonly menuItems = MENU_ITEMS;

  expanded = signal(false);

  toggleSidebar() {
    this.expanded.update((v) => !v);
  }

  logout() {
    this.authStore.logout();
    this.router.navigate(['/auth/login']);
  }
}

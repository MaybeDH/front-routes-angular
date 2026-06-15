import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';
import { LucideAngularModule, PanelLeftClose, PanelLeftOpen } from 'lucide-angular';
import { AccountSwitcher } from '../account-switcher/account-switcher';
import { MENU_ITEMS, MENU_ITEMS_FOOTER, MenuItem } from './menu-data';
import { SidebarService } from './sidebar.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideAngularModule, AccountSwitcher],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css'],
})
export class Sidebar {
  private authStore = inject(AuthStore);
  protected sidebarService = inject(SidebarService);

  readonly PanelLeftClose = PanelLeftClose;
  readonly PanelLeftOpen = PanelLeftOpen;

  // Items visibles segun el rol en el tenant activo.
  readonly menuItems = computed(() => this.visibleItems(MENU_ITEMS));
  readonly menuItemsFooter = computed(() => this.visibleItems(MENU_ITEMS_FOOTER));

  private visibleItems(items: MenuItem[]): MenuItem[] {
    return items.filter((item) => !item.roles || this.authStore.hasRole(item.roles));
  }

  isMobile = signal(window.innerWidth < 1024);

  @HostListener('window:resize')
  onResize() {
    this.isMobile.set(window.innerWidth < 1024);
  }

  closeSidebarOnMobile() {
    if (this.isMobile()) {
      this.sidebarService.closeSidebar();
    }
  }
}

import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';
import { LucideAngularModule, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-angular';
import { RtButton } from '../../rt-button/rt-button';
import { MENU_ITEMS, MENU_ITEMS_FOOTER } from './menu-data';
import { SidebarService } from './sidebar.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideAngularModule, RtButton],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css'],
})
export class Sidebar {
  private authStore = inject(AuthStore);
  private router = inject(Router);
  protected sidebarService = inject(SidebarService);

  readonly LogOut = LogOut;
  readonly PanelLeftClose = PanelLeftClose;
  readonly PanelLeftOpen = PanelLeftOpen;
  readonly menuItems = MENU_ITEMS;
  readonly menuItemsFooter = MENU_ITEMS_FOOTER;

  isMobile = signal(window.innerWidth < 1024);

  @HostListener('window:resize')
  onResize() {
    this.isMobile.set(window.innerWidth < 1024);
  }

  logout() {
    this.authStore.logout();
    this.router.navigate(['/auth/login']);
  }

  closeSidebarOnMobile() {
    if (this.isMobile()) {
      this.sidebarService.closeSidebar();
    }
  }
}

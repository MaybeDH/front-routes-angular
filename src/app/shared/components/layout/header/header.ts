import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';
import { AccountService } from '../../../../core/services/account.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { SidebarService } from '../sidebar/sidebar.service';
import { LucideAngularModule, Search, Sun, Moon, Menu } from 'lucide-angular';
import { RtBadge } from '../../rt-badge/rt-badge';
import { NotificationBell } from '../../../../features/notification/components/notification-bell/notification-bell';

@Component({
  selector: 'app-header',
  imports: [RouterLink, LucideAngularModule, RtBadge, NotificationBell],
  templateUrl: './header.html',
})
export class Header {
  private authStore = inject(AuthStore);
  private accountService = inject(AccountService);
  protected themeService = inject(ThemeService);
  protected sidebarService = inject(SidebarService);

  readonly Search = Search;
  readonly Sun = Sun;
  readonly Moon = Moon;
  readonly Menu = Menu;

  fullName = this.authStore.user()?.fullName;

  logout() {
    this.accountService.logoutActive();
  }
}

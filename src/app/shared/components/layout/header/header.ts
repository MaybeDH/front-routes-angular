import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';
import { ThemeService } from '../../../../core/services/theme.service';
import { LucideAngularModule, Search, Bell, Sun, Moon } from 'lucide-angular';

@Component({
  selector: 'app-header',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './header.html',
})
export class Header {
  private authStore = inject(AuthStore);
  private router = inject(Router);
  protected themeService = inject(ThemeService);

  readonly Search = Search;
  readonly Bell = Bell;
  readonly Sun = Sun;
  readonly Moon = Moon;

  logout() {
    this.authStore.logout();
    this.router.navigate(['/auth/login']);
  }
}

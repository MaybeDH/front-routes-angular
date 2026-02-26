import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';
import { LucideAngularModule, Search, Bell } from 'lucide-angular';

@Component({
  selector: 'app-header',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './header.html',
})
export class Header {
  private authStore = inject(AuthStore);
  private router = inject(Router);

  readonly Search = Search;
  readonly Bell = Bell;

  logout() {
    this.authStore.logout();
    this.router.navigate(['/auth/login']);
  }
}

import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../../../store/auth.store';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  templateUrl: './sidebar.html',
})
export class Sidebar {
  private authStore = inject(AuthStore);
  private router = inject(Router);

  logout() {
    this.authStore.logout();
    this.router.navigate(['/auth/login']);
  }
}

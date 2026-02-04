import { Component, inject } from '@angular/core';
import { Router, RouterLink } from "@angular/router";
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  templateUrl: './sidebar.html',
})
export class Sidebar { 
  // authService = inject(AuthService);
   private authService = inject(AuthService);
  private router = inject(Router);

  logout(){
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }
}

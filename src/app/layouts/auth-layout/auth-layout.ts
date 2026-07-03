import { Component } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { LucideAngularModule, Caravan } from 'lucide-angular';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, LucideAngularModule],
  templateUrl: './auth-layout.html',
})
export default class AuthLayout {
  readonly Caravan = Caravan;
}

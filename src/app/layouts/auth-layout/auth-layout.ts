import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LucideAngularModule, Caravan } from 'lucide-angular';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, LucideAngularModule],
  templateUrl: './auth-layout.html',
})
export default class AuthLayout {
  readonly Caravan = Caravan;
}

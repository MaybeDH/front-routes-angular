import { Component, inject, signal } from '@angular/core';
import { RtCard } from "../../../../shared/components/rt-card/rt-card";
import { RtButton } from "../../../../shared/components/rt-button/rt-button";
import { RtAlert } from "../../../../shared/components/rt-alert/rt-alert";
import { RtAvatar } from "../../../../shared/components/rt-avatar/rt-avatar";
import { CommonModule, DatePipe } from '@angular/common';
import { BadgeCheck, CircleCheck, CircleMinus, CircleUser, Download, KeyRound, LockKeyhole, LucideAngularModule, SquarePen } from "lucide-angular";
import { AuthApiService } from '../../../auth/services/auth-api.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { EditPassword } from "../edit-password/edit-password";
 
 
interface SecurityInfo {
  passwordLastUpdatedDaysAgo: number;
  twoFactorEnabled: boolean;
  lastAccessTime: string;
  lastAccessLocation: string;
}
 
@Component({
  selector: 'app-profile',
  imports: [RtButton, LucideAngularModule, RtCard, DatePipe, EditPassword],
  templateUrl: './profile.html',
})
export class Profile { 
  
  protected readonly Download = Download;
  protected readonly KeyRound = KeyRound;
  protected readonly LockKeyhole = LockKeyhole;
  protected readonly SquarePen = SquarePen;
  protected readonly BadgeCheck = BadgeCheck;
  protected readonly CircleCheck = CircleCheck;
  protected readonly CircleMinus = CircleMinus;
  protected readonly CircleUser = CircleUser;

  showChangePassword = signal(false);
  private readonly authService = inject(AuthApiService);
   protected readonly profileResource = rxResource({
    stream: ()=> this.authService.getMe(),
  });
 
  security = signal<SecurityInfo>({
    passwordLastUpdatedDaysAgo: 45,
    twoFactorEnabled: true,
    lastAccessTime: 'Hoy, 08:42 AM',
    lastAccessLocation: 'Ciudad de México',
  });
 
  onEditProfile(): void {
    console.log('Edit profile clicked');
  }
 
  onChangePassword(): void {
    this.showChangePassword.set(true);
  }
}

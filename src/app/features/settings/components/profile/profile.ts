import { Component, signal } from '@angular/core';
import { RtCard } from "../../../../shared/components/rt-card/rt-card";
import { RtButton } from "../../../../shared/components/rt-button/rt-button";
import { RtAlert } from "../../../../shared/components/rt-alert/rt-alert";
import { RtAvatar } from "../../../../shared/components/rt-avatar/rt-avatar";
import { CommonModule } from '@angular/common';
import { BadgeCheck, CircleCheck, CircleMinus, CircleUser, Download, KeyRound, LockKeyhole, LucideAngularModule, SquarePen } from "lucide-angular";
 
interface UserProfile {
  fullName: string;
  role: string;
  email: string;
  phone: string;
  operationZone: string;
}
 
interface SecurityInfo {
  passwordLastUpdatedDaysAgo: number;
  twoFactorEnabled: boolean;
  lastAccessTime: string;
  lastAccessLocation: string;
}
 
@Component({
  selector: 'app-profile',
  imports: [RtButton, LucideAngularModule, RtCard],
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
   profile = signal<UserProfile>({
    fullName: 'Carlos Mendoza Rivas',
    role: 'Administrador de Flota',
    email: 'cmendoza@trueroute.com',
    phone: '+52 55 1234 5678',
    operationZone: 'Norte - Sector A',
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
    console.log('Change password clicked');
  }
}

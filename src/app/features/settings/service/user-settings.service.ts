import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({providedIn: 'root'})
export class UserSettingsService {
    
  private readonly http = inject(HttpClient);

  changePassword(oldPassword: string, newPassword: string) {
    return this.http.put(`${baseUrl}/change-password`,{ oldPassword, newPassword })
  }
}
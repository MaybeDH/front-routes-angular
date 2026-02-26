import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthStore } from '../../store/auth.store';
import { UserRole } from '../../models/user.model';

export const roleGuard = (requiredRole: UserRole): CanActivateFn => {
  return (route, state) => {
    const authStore = inject(AuthStore);
    const router = inject(Router);
    
    const user = authStore.user();
    
    if (user?.role === requiredRole) {
      return true;
    }
    
    // Redirigir según rol
    if (user?.role === 'driver') {
      router.navigate(['/mobile']);
    } else {
      router.navigate(['/dashboard']);
    }
    
    return false;
  };
};
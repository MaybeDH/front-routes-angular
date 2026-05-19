import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthStore } from '../../store/auth.store';

export const superAdminGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  if (authStore.isSuperAdmin()) {
    return true;
  }

  router.navigate(['/dashboard']);
  return false;
};

/** Allows access to superadmins and tenant-level admins. */
export const adminGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  if (authStore.isSuperAdmin() || authStore.user()?.tenantRole === 'admin') {
    return true;
  }

  router.navigate(['/dashboard']);
  return false;
};
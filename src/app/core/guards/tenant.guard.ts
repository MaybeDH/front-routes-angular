import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthStore } from '../../store/auth.store';

export const tenantGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  if (authStore.hasActiveTenant()) {
    return true;
  }

  router.navigate(['/auth/tenant-select']);
  return false;
};

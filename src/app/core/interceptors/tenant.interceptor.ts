import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthStore } from '../../store/auth.store';

export const tenantInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const tenantId = authStore.activeTenantId();

  const isAuthRoute = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  if (tenantId && !isAuthRoute) {
    req = req.clone({
      setHeaders: {
        'X-Tenant-Id': btoa(tenantId),
      },
    });
  }

  return next(req);
};

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, switchMap, throwError } from 'rxjs';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../features/auth/services/auth-api.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const authApi = inject(AuthApiService);
  const router = inject(Router);
  const token = authStore.accessToken();

  // No adjuntar token a rutas de auth (login, refresh)
  const isAuthRoute = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  if (token && !isAuthRoute) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  const dropActiveAccount = () => {
    const next = authStore.removeActiveAccount();
    router.navigate([next ? '/dashboard' : '/auth/login']);
  };

  return next(req).pipe(
    catchError((error) => {
      if (error.status === 401 && !isAuthRoute) {
        const refreshToken = authStore.refreshToken();

        if (refreshToken) {
          return authApi.refreshToken(refreshToken).pipe(
            map((response) => response.data),
            switchMap((tokens) => {
              authStore.setTokens(tokens);

              const retryReq = req.clone({
                setHeaders: {
                  Authorization: `Bearer ${tokens.accessToken}`,
                },
              });

              return next(retryReq);
            }),
            catchError(() => {
              dropActiveAccount();
              return throwError(() => error);
            }),
          );
        }

        dropActiveAccount();
        return throwError(() => error);
      }

      // 403 con X-Tenant-Id: la membresía del tenant activo fue revocada
      // (o nunca existió). El token sigue siendo válido, así que NO
      // deslogueamos: limpiamos solo el tenant activo y mandamos al
      // selector para que el user elija otro (RF-07 + RF-03).
      if (error.status === 403 && req.headers.has('X-Tenant-Id')) {
        authStore.clearActiveTenant();
        router.navigate(['/auth/tenant-select']);
        return throwError(() => error);
      }

      return throwError(() => error);
    }),
  );
};

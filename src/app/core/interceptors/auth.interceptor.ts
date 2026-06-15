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
      }

      return throwError(() => error);
    }),
  );
};

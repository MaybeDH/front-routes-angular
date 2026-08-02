import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../features/auth/services/auth-api.service';

/**
 * Refresh en vuelo compartido (single-flight).
 *
 * Estado a nivel de módulo: la app corre en el navegador y el interceptor
 * funcional es un singleton de facto. Si algún día se agrega SSR, esto debe
 * moverse a AuthStore, porque en SSR el módulo se comparte entre requests
 * de distintos usuarios.
 */
let refreshInFlight: Observable<string> | null = null;

const isAuthRoute = (url: string) =>
  url.includes('/auth/login') || url.includes('/auth/refresh');

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const authApi = inject(AuthApiService);
  const router = inject(Router);

  const token = authStore.accessToken();
  const skipAuth = isAuthRoute(req.url);

  if (token && !skipAuth) {
    req = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  const withToken = (request: HttpRequest<unknown>, accessToken: string) =>
    request.clone({
      setHeaders: { Authorization: `Bearer ${accessToken}` },
    });

  /**
   * Cierra la sesión del tenant activo. Si el usuario tiene otra cuenta
   * disponible lo mandamos al dashboard; si no, al login.
   *
   * Se invoca UNA sola vez por ciclo de refresh, porque vive dentro del
   * pipeline compartido: aunque 6 peticiones esperen el mismo refresh,
   * el catchError de abajo corre una vez.
   */
  const dropActiveAccount = () => {
    const remainingAccount = authStore.removeActiveAccount();
    refreshInFlight = null;
    router.navigate([remainingAccount ? '/dashboard' : '/auth/login']);
  };

  /**
   * Devuelve el refresh en curso o arranca uno nuevo. Todas las peticiones
   * que reciban 401 mientras haya uno en vuelo se enganchan al mismo
   * Observable en lugar de disparar el suyo.
   */
  const getRefresh = (refreshToken: string): Observable<string> => {
    if (refreshInFlight) return refreshInFlight;

    refreshInFlight = authApi.refreshToken(refreshToken).pipe(
      map((response) => response.data),
      tap((tokens) => authStore.setTokens(tokens)),
      map((tokens) => tokens.accessToken),
      catchError((refreshError) => {
        // Cualquier fallo del refresh (401, 403, red) = sesión terminada.
        // No miramos el status: el backend responde 403 y no hay reintento posible.
        dropActiveAccount();
        return throwError(() => refreshError);
      }),
      finalize(() => {
        refreshInFlight = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    return refreshInFlight;
  };

  return next(req).pipe(
    catchError((error) => {
      // 401 en el propio /auth/refresh o /auth/login: no hay nada que renovar.
      if (error.status === 401 && !skipAuth) {
        const refreshToken = authStore.refreshToken();

        if (!refreshToken) {
          dropActiveAccount();
          return throwError(() => error);
        }

        return getRefresh(refreshToken).pipe(
          switchMap((accessToken) => next(withToken(req, accessToken))),
          catchError(() => throwError(() => error)),
        );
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
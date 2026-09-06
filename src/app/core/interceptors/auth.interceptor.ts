import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../features/auth/services/auth-api.service';
import { VisitQueueService } from '../services/visit-queue.service';
import { ToastService } from '../services/toast.service';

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

/**
 * Distingue "el backend rechazó la sesión" de "no pude llegar al backend".
 *
 * Solo lo primero termina la sesión. Un fallo de transporte (sin red, DNS,
 * CORS, timeout) o un 5xx dejan el refresh token intacto: el problema es el
 * camino, no la credencial.
 *
 * Ante la duda se conserva la sesión, y esa asimetría es deliberada: una
 * sesión mantenida de más no expone nada nuevo, porque el backend sigue
 * validando cada request y una revocación real vuelve como 401/403 en cuanto
 * haya señal. Una sesión cerrada de menos, en cambio, borra el tenant activo
 * de IndexedDB y deja la cola de visitas sin sincronizar.
 */
const isSessionRejection = (error: unknown): boolean =>
  error instanceof HttpErrorResponse &&
  error.status !== 0 &&
  error.status !== 408 &&
  error.status < 500;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const authApi = inject(AuthApiService);
  const router = inject(Router);
  const visitQueue = inject(VisitQueueService);
  const toast = inject(ToastService);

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
    // Al cerrar la sesion se limpia el tenant de IndexedDB, y sin el header
    // X-Tenant-Id el service worker ya no puede sincronizar lo encolado. No
    // podemos recuperarlo aca —la sesion termino de verdad— pero al menos no
    // se pierde en silencio: el usuario se entera de cuanto quedo sin subir.
    const stranded = visitQueue.pendingCount();
    if (stranded > 0) {
      toast.warning(
        'Sesión cerrada con registros sin sincronizar',
        `Quedaron ${stranded} registro(s) guardados en este dispositivo que no se alcanzaron a enviar.`,
      );
    }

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
      catchError((refreshError: unknown) => {
        // Solo un rechazo explícito del backend cierra la sesión. Si el refresh
        // se cayó por transporte, la sesión queda viva y se recupera sola: el
        // próximo request que reciba 401 reintenta el refresh (finalize limpia
        // refreshInFlight), y en cuanto vuelve la señal entra.
        //
        // Esto importa en campo: con señal intermitente el token vence y el
        // refresh falla por red con un refresh token válido. Desloguear ahí
        // borraba el tenant de IndexedDB, el service worker mandaba la cola sin
        // X-Tenant-Id, el backend la rechazaba como error de cliente y los items
        // quedaban en 'error' terminal.
        if (isSessionRejection(refreshError)) {
          dropActiveAccount();
        }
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
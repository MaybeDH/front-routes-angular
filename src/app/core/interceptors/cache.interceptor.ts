import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, of, switchMap, tap, throwError } from 'rxjs';
import { AuthStore } from '../../store/auth.store';
import { ApiCacheService } from '../services/api-cache.service';
import { StaleDataService } from '../offline/stale-data.service';
import { SKIP_OFFLINE_CACHE } from '../constants/http-context-tokens';

/**
 * Guarda toda respuesta GET y la vuelve a servir cuando la red falla.
 *
 * Debe registrarse ULTIMO en withInterceptors(): al ser el mas interno, ve el
 * error antes que errorInterceptor y lo convierte en respuesta. Si estuviera
 * mas afuera, el usuario veria el toast "Sin conexion" aunque el dato se haya
 * servido igual desde el disco.
 *
 * Solo cubre lectura. Las escrituras no se encolan aca: las del campo ya tienen
 * su cola con idempotencia, y el resto se bloquea en la UI con [offlineDisabled].
 */
export const cacheInterceptor: HttpInterceptorFn = (req, next) => {
  const cacheable =
    req.method === 'GET' &&
    req.responseType === 'json' &&
    !req.context.get(SKIP_OFFLINE_CACHE);
  if (!cacheable) return next(req);

  const authStore = inject(AuthStore);
  const cache = inject(ApiCacheService);
  const stale = inject(StaleDataService);

  // Sin tenant activo no hay a quien atribuir la respuesta, y guardarla podria
  // exponerla al siguiente tenant que entre en este dispositivo.
  const tenantId = authStore.activeTenantId();
  if (!tenantId) return next(req);

  const url = req.urlWithParams;
  const key = `${tenantId}|${url}`;

  return next(req).pipe(
    tap((event: HttpEvent<unknown>) => {
      if (!(event instanceof HttpResponse) || event.body == null) return;
      stale.markFresh();
      void cache
        .save({ key, tenantId, url, body: event.body })
        .catch(() => undefined);
    }),
    catchError((error: unknown) => {
      if (!isRecoverable(error)) return throwError(() => error);

      return from(cache.get(key)).pipe(
        catchError(() => of(undefined)),
        switchMap((hit) => {
          if (!hit) return throwError(() => error);
          stale.markStale(hit.cachedAt);
          return of(new HttpResponse({ body: hit.body, status: 200, url }));
        }),
      );
    }),
  );
};

/**
 * Solo se recurre al cache cuando no se pudo llegar al servidor o el servidor
 * fallo. Un 401 o un 403 son respuestas legitimas: deben seguir intactas para
 * que authInterceptor renueve el token o limpie el tenant revocado, y para no
 * tapar una perdida de permisos con datos viejos.
 */
function isRecoverable(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
}

import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, tap, throwError } from 'rxjs';
import { ConnectivityService } from '../offline/connectivity.service';

/**
 * Le da a ConnectivityService la unica evidencia real de conectividad que
 * existe: como termina el trafico HTTP.
 *
 * Debe registrarse el ULTIMO de todos, incluso por dentro de cacheInterceptor.
 * Al ser el mas interno ve el resultado crudo de la red; si estuviera por
 * afuera, el cache ya habria convertido el fallo en una respuesta 200 y aca
 * llegaria como exito, reportando que hay conexion justo cuando no la hay.
 *
 * No transforma nada: observa y vuelve a lanzar el error tal cual.
 */
export const connectivityInterceptor: HttpInterceptorFn = (req, next) => {
  const connectivity = inject(ConnectivityService);

  return next(req).pipe(
    tap((event: HttpEvent<unknown>) => {
      if (event instanceof HttpResponse) connectivity.reportReachable();
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        // status 0 es el unico que significa "no llegue al servidor". Cualquier
        // otro codigo, 500 incluido, es una respuesta: el servidor contesto, asi
        // que la red funciona aunque el backend este roto.
        if (error.status === 0) connectivity.reportUnreachable();
        else connectivity.reportReachable();
      }
      return throwError(() => error);
    }),
  );
};

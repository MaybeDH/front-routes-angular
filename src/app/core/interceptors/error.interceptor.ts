import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { SKIP_GLOBAL_ERROR } from '../constants/http-context-tokens';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (!req.context.get(SKIP_GLOBAL_ERROR) && shouldNotify(req.url, error)) {
        const { title, description } = resolveError(error);
        toast.error(title, description);
      }

      return throwError(() => error);
    }),
  );
};

/**
 * Un error de sesión NO es un error de petición. Cuando el token vence,
 * todas las llamadas en vuelo fallan a la vez; si cada una notificara,
 * el usuario vería una pila de toasts por algo que es un único evento.
 * El authInterceptor se encarga de renovar o cerrar sesión, y de avisar
 * una sola vez.
 */
function shouldNotify(url: string, error: HttpErrorResponse): boolean {
  // 401: lo maneja el authInterceptor (renueva token o cierra sesión).
  if (error.status === 401) return false;

  // El refresh y el login viajan por HttpClient, así que también pasan
  // por aquí. Sus fallos ya tienen tratamiento propio: el refresh cierra
  // sesión, y el login muestra el error en el formulario.
  if (url.includes('/auth/refresh') || url.includes('/auth/login')) return false;

  // 403 con X-Tenant-Id: membresía revocada. El authInterceptor redirige
  // al selector de tenant; "Acción no permitida" sería un mensaje engañoso.
  if (error.status === 403 && error.headers?.has?.('X-Tenant-Id')) return false;

  return true;
}

function resolveError(error: HttpErrorResponse): { title: string; description?: string } {
  if (error.status === 0) {
    return {
      title: 'Sin conexión',
      description: 'Verifica tu conexión a internet e intenta nuevamente',
    };
  }

  if (error.status === 400) {
    return {
      title: error.error?.message || 'Datos inválidos',
    };
  }

  if (error.status === 403) {
    return {
      title: 'Acción no permitida',
      description: 'No tienes permiso para realizar esta acción',
    };
  }

  if (error.status === 404) {
    return {
      title: 'Recurso no encontrado',
    };
  }

  if (error.status === 500) {
    return {
      title: 'Error del servidor',
      description: 'Intenta nuevamente en unos momentos',
    };
  }

  return { title: 'Ha ocurrido un error inesperado' };
}
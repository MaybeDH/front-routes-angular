import { HttpInterceptorFn, HttpErrorResponse, HttpContext } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { SKIP_GLOBAL_ERROR } from '../constants/http-context-tokens';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const skip = req.context.get(SKIP_GLOBAL_ERROR);

      if (!skip) {
        const { title, description } = resolveError(error);
        toast.error(title, description);
      }

      return throwError(() => error);
    }),
  );
};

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

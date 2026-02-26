import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
// import { ToastService } from '../services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
//   const toast = inject(ToastService);
  
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let message = 'Ha ocurrido un error inesperado';
      
      if (error.status === 0) {
        message = 'No hay conexión a internet';
      } else if (error.status === 400) {
        message = error.error?.message || 'Datos inválidos';
      } else if (error.status === 403) {
        message = 'No tienes permiso para realizar esta acción';
      } else if (error.status === 404) {
        message = 'Recurso no encontrado';
      } else if (error.status === 500) {
        message = 'Error interno del servidor';
      }
      
    //   toast.error(message);
      
      return throwError(() => error);
    })
  );
};
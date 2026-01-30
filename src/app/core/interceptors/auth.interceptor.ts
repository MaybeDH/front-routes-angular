import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../services/api/auth-api.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const authApi = inject(AuthApiService);
  
  const token = authStore.accessToken();
  
  // No agregar token a rutas de auth
  if (req.url.includes('/auth/login') || req.url.includes('/auth/refresh')) {
    return next(req);
  }
  
  // Agregar token si existe
  if (token) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }
  
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.includes('/auth/')) {
        // Intentar refresh token
        // return authApi.refreshToken().pipe(
        //   switchMap((response) => {
        //     authStore.setTokens(response.accessToken, response.refreshToken);
            
        //     const newReq = req.clone({
        //       setHeaders: {
        //         Authorization: `Bearer ${response.accessToken}`
        //       }
        //     });
            
        //     return next(newReq);
        //   }),
        //   catchError((refreshError) => {
        //     authStore.logout();
        //     return throwError(() => refreshError);
        //   })
        // );
      }
      
      return throwError(() => error);
    })
  );
};
import {
  HttpInterceptorFn,
  HttpErrorResponse,
  HttpRequest,
  HttpHandlerFn,
  HttpEvent,
  HttpEventType,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, Observable, switchMap, throwError, tap } from 'rxjs';
import { AuthStore } from '../../store/auth.store';
import { AuthApiService } from '../../services/api/auth-api.service';
import { AuthService } from '../services/auth.service';

export function authInterceptor(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> {
  const authStore = inject(AuthStore);
  const authApi = inject(AuthApiService);

  // const token = authStore.accessToken();
  const token = inject(AuthService).token();
  console.log("token; ",token)

  if (token) {
    req = req.clone({
      setHeaders: {
        'Authorization': `Bearer ${token}`
      }
    });
  }

  // No agregar token a rutas de auth
  // if (req.url.includes('/auth/login') || req.url.includes('/auth/refresh')) {
  //   return next(req);
  // }

  return next(req);
}

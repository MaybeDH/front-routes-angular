import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
// import { LoadingService } from '../services/loading.service';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
//   const loading = inject(LoadingService);
  
  // Excluir ciertas rutas del loading global
  const excludedUrls = ['/api/sync/', '/api/auth/refresh'];
  const shouldSkip = excludedUrls.some(url => req.url.includes(url));
  
  if (shouldSkip) {
    return next(req);
  }
  
//   loading.show();
  
  return next(req).pipe(
    // finalize(() => loading.hide())
  );
};
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
  isDevMode,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { tenantInterceptor } from './core/interceptors/tenant.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { provideServiceWorker } from '@angular/service-worker';
import { loadingInterceptor } from './core/interceptors/loading.interceptor';
import { cacheInterceptor } from './core/interceptors/cache.interceptor';
import { connectivityInterceptor } from './core/interceptors/connectivity.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideBrowserGlobalErrorListeners(),

    provideHttpClient(
      withFetch(),
      // El orden del final es load-bearing y va de afuera hacia adentro:
      //
      // cacheInterceptor por dentro de errorInterceptor, para convertir el
      // fallo de red en respuesta antes de que el error llegue al toast.
      //
      // connectivityInterceptor por dentro de cache, porque es el unico que
      // tiene que ver el resultado CRUDO: mas afuera veria el 200 que fabrica
      // el cache y reportaria conexion justo cuando no la hay.
      withInterceptors([
        tenantInterceptor,
        authInterceptor,
        errorInterceptor,
        loadingInterceptor,
        cacheInterceptor,
        connectivityInterceptor,
      ]),
    ),

    provideServiceWorker('combined-sw.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerImmediately',
    }),
  ],
};

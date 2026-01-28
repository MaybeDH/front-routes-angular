import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),
    provideBrowserGlobalErrorListeners(),
    
    provideHttpClient(withFetch())
    //TODO
    // provideHttpClient(
    //   withInterceptors([authInterceptor, errorInterceptor, loadingInterceptor])
    // ),
    // provideAnimations(),
  ]
};

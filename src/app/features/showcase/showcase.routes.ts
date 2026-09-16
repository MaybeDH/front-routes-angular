import { Routes } from '@angular/router';

export const showcaseRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/showcase/showcase'),
  },
];

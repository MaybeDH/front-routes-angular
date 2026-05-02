import { Routes } from '@angular/router';

export const visitsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/visit/visit'),
  },
];

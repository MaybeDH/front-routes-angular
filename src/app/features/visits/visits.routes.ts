import { Routes } from '@angular/router';

export const visitsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/visit/visit'),
  },
  {
    path: ':idVisit',
    loadComponent: () => import('./pages/visit/detail-visit/detail-visit'),
  },
];

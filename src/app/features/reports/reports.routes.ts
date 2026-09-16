import { Routes } from '@angular/router';

export const reportsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/reports-catalog/reports-catalog'),
  },
  {
    path: ':reportId',
    loadComponent: () => import('./pages/report-preview/report-preview'),
  },
];

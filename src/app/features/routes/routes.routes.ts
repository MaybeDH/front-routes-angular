import { Routes } from '@angular/router';

export const routesRoutes: Routes = [
  {
    path: 'search-route',
    loadComponent: () => import('./pages/route/search-route/search-route'),
  },
  {
    path: ':routeId',
    loadComponent: () => import('./pages/route/route/route'),
  },
  {
    path: ':routeId/assign',
    loadComponent: () => import('./pages/route/assign-route'),
  },
  {
    path: ':routeId/execute',
    loadComponent: () => import('./pages/route/route/execute/execute'),
  },

  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '/notfound',
  },
];

export default routesRoutes;

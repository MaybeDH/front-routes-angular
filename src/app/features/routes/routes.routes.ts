import { Routes } from '@angular/router';

export const routesRoutes: Routes = [
  {
    path: 'search-route',
    loadComponent: () => import('./pages/route/search-route'),
  },
  {
    path: ':routeId',
    loadComponent: () => import('./pages/route/route'),
  },

  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '/notfound',
  },
];

export default routesRoutes;

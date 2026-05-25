import { Routes } from '@angular/router';
import { adminGuard } from '../../core/guards/role.guard';

export const routesRoutes: Routes = [
  {
    path: 'search-route',
    loadComponent: () => import('./pages/route/search-route/search-route'),
  },
  {
    path: 'execute/:routeExecutionId',
    loadComponent: () => import('./pages/route/execute/execute'),
  },
  {
    path: ':routeId',
    loadComponent: () => import('./pages/route/route/route'),
  },
  {
    path: ':routeId/optimize',
    loadComponent: () => import('./pages/route/route/optimize/optimize'),
  },
  {
    path: ':routeId/execute',
    loadComponent: () => import('./pages/route/route/execute/execute'),
  },
  {
    path: ':routeId/watch',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/route/route/watch/watch'),
  },

  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '/notfound',
  },
];

export default routesRoutes;

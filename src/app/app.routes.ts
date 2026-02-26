import { Routes } from '@angular/router';

export const routes: Routes = [
  // {
  //   path: 'auth',
  //   loadChildren: () => import('./features/auth/auth.routes').then((m) => m.authRoutes),
  // },
  {
    path: 'auth',
    loadComponent: () => import('./layouts/auth-layout/auth-layout'),
    children: [
      {
        path: '',
        loadChildren: () => import('./features/auth/auth.routes').then((m) => m.authRoutes),
      },
      // {
      //   path: '**',
      //   redirectTo: 'auth',
      // },
    ],
  },
  {
    path: '',
    // canActivate: [authGuard, roleGuard('admin')]
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then((m) => m.AdminLayout),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },

      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.dashboardRoutes),
      },
      {
        path: 'waypoint',
        loadChildren: () => import('./features/waypoints/waypoints.routes'),
      },
      {
        path: 'route',
        loadChildren: () => import('./features/routes/routes.routes'),
      },
      {
        path: 'visits',
        loadChildren: () => import('./features/visits/visits.routes').then((m) => m.visitsRoutes),
      },
      {
        path: 'claims',
        loadChildren: () => import('./features/claims/claims.routes').then((m) => m.claimsRoutes),
      },
      {
        path: 'reports',
        loadChildren: () =>
          import('./features/reports/reports.routes').then((m) => m.reportsRoutes),
      },
      {
        path: 'showcase',
        loadChildren: () =>
          import('./features/showcase/showcase.routes').then((m) => m.showcaseRoutes),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'auth',
  },
];

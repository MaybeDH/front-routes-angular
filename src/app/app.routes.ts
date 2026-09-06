import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { tenantGuard } from './core/guards/tenant.guard';
import { adminGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/landing-page/landing-page'),
  },
  {
    path: 'auth',
    loadComponent: () => import('./layouts/auth-layout/auth-layout'),
    children: [
      {
        path: '',
        loadChildren: () => import('./features/auth/auth.routes').then((m) => m.authRoutes),
      },
    ],
  },
  {
    path: 'privacy-policy',
    loadComponent: () => import('./features/legal/pages/privacy-policy/privacy-policy'),
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/legal/pages/terms/terms'),
  },
  {
    path: '',
    canActivate: [authGuard, tenantGuard],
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
        path: 'analytics',
        canActivate: [adminGuard],
        loadChildren: () =>
          import('./features/analytics/analytics.routes').then((m) => m.analyticsRoutes),
      },
      {
        path: 'reports',
        canActivate: [adminGuard],
        loadChildren: () =>
          import('./features/reports/reports.routes').then((m) => m.reportsRoutes),
      },
      {
        path: 'audit',
        canActivate: [adminGuard],
        loadChildren: () => import('./features/audit/audit.routes').then((m) => m.auditRoutes),
      },
      {
        path: 'showcase',
        loadChildren: () =>
          import('./features/showcase/showcase.routes').then((m) => m.showcaseRoutes),
      },
      {
        path: 'settings',
        loadChildren: () =>
          import('./features/settings/settings.routes').then((m)=>m.settingsRoutes),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'auth',
  },
];

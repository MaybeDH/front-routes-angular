import { Routes } from '@angular/router';

export const reportsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/reports-shell/reports-shell'),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/reports-overview/reports-overview'),
      },
      {
        path: 'performance',
        loadComponent: () =>
          import('./components/performance-metrics/performance-metrics').then(
            (m) => m.PerformanceMetrics,
          ),
      },
      {
        path: 'activity',
        loadComponent: () => import('./pages/reports-activity/reports-activity'),
      },
      {
        path: 'waypoints',
        loadComponent: () => import('./pages/reports-waypoints/reports-waypoints'),
      },
    ],
  },
];

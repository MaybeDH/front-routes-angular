import { Routes } from '@angular/router';

export const analyticsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/analytics-shell/analytics-shell'),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/analytics-overview/analytics-overview'),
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
        loadComponent: () => import('./pages/analytics-activity/analytics-activity'),
      },
      {
        path: 'waypoints',
        loadComponent: () => import('./pages/analytics-waypoints/analytics-waypoints'),
      },
    ],
  },
];

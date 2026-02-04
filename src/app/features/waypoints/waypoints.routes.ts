import { Routes } from '@angular/router';

export const waypointsRoutes: Routes = [
  {
    path: 'new',
    loadComponent: () => import('./pages/waypoint-form/waypoint-form').then((m) => m.WaypointForm),
  },
  {
    path: '',
    loadComponent: () => import('./pages/waypoint-list/waypoint-list').then((m) => m.WaypointList),
  },
];

import { Routes } from '@angular/router';

export const waypointsRoutes: Routes = [
  {
    path: 'search-waypoint',
    loadComponent: () => import('./pages/waypoint/search-waypoint'),
  },
  {
    path: ':waypointId',
    loadComponent: () => import('./pages/waypoint/waypoint'),
  },

  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '/notfound',
  },
];

export default waypointsRoutes;

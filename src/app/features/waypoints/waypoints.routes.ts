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
    path: ':waypointId/map',
    loadComponent: () => import('./pages/waypoint/waypoint-map/waypoint-map'),
  },
  
  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '/notfound',
  },
];

export default waypointsRoutes;

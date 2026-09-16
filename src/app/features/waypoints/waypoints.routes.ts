import { Routes } from '@angular/router';

export const waypointsRoutes: Routes = [
  {
    path: 'search-waypoint',
    loadComponent: () => import('./pages/waypoint/search-waypoint'),
  },
  {
    path: 'geography-waypoint',
    loadComponent: () => import('./pages/waypoint/geography-waypoints/geography-waypoints'),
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
    path: ':waypointId/history',
    loadComponent: () => import('./pages/waypoint/waypoint-history/waypoint-history'),
  },
  
  {
    path: '**',
    pathMatch: 'full',
    redirectTo: '/notfound',
  },
];

export default waypointsRoutes;

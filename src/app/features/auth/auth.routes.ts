import { Routes } from '@angular/router';
import { Login } from './pages/login/login';
import { authGuard } from '../../core/guards/auth.guard';

export const authRoutes: Routes = [
  {
    path: '',
    children: [
      {
        path: 'login',
        component: Login,
      },
      {
        path: 'tenant-select',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./pages/tenant-select/tenant-select').then((m) => m.TenantSelect),
      },
      {
        path: '**',
        redirectTo: 'login',
      },
    ],
  },
];
export default authRoutes;

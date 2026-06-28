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
        path: 'register',
        loadComponent: () => import('./pages/register/register').then((m) => m.Register),
      },
      {
        path: 'join',
        loadComponent: () => import('./pages/join/join').then((m) => m.Join),
      },
      {
        path: 'verify-registration',
        loadComponent: () =>
          import('./pages/verify-registration/verify-registration').then(
            (m) => m.VerifyRegistration,
          ),
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./pages/forgot-password/forgot-password').then((m) => m.ForgotPassword),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./pages/reset-password/reset-password').then((m) => m.ResetPassword),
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

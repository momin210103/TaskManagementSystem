import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth-guard';
import { Layout } from './layouts/layout/layout';
import { roleGuard } from './core/guards/role.guard';
import { Tasks } from './features/tasks/tasks';
import { Notifications } from './features/notifications/notifications';

export const routes: Routes = [
  // Public routes
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'forbidden',
    loadComponent: () => import('./features/forbidden/forbidden').then((m) => m.Forbidden),
  },

  // Protected application layout
  {
    path: '',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/users').then((m) => m.Users),
      },
      {
        path: 'users/create',
        loadComponent: () =>
          import('./features/users/create-user/create-user').then((m) => m.CreateUser),
        canActivate: [roleGuard],
        data: { roles: ['Admin'] },
      },
      {
        path: 'teams',
        loadComponent: () => import('./features/teams/teams').then((m) => m.Teams),
        canActivate: [authGuard],
      },
      {
        path: 'tasks',
        component: Tasks,
        title: 'Tasks',
      },
      {
        path: 'tasks/:id',
        loadComponent: () =>
          import('./features/task-details/task-details').then((m) => m.TaskDetails),
      },
      {
        path: 'calendar',
        loadComponent: () => import('./features/calendar/calendar').then((m) => m.Calendar),
        title: 'Calendar',
      },
      {
        path: 'notifications',
        component: Notifications,
        title: 'Notifications',
      },
    ],
  },

  // Unknown routes
  {
    path: '**',
    redirectTo: 'login',
  },
];

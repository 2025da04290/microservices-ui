import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SessionService } from './session';

const requireLogin: CanActivateFn = () =>
  inject(SessionService).isLoggedIn() || inject(Router).createUrlTree(['/login']);

const skipIfLoggedIn: CanActivateFn = () =>
  !inject(SessionService).isLoggedIn() || inject(Router).createUrlTree(['/dashboard']);

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [skipIfLoggedIn],
    loadComponent: () => import('./login').then((m) => m.LoginPage),
    title: 'Sign in · Orderly',
  },
  {
    path: 'dashboard',
    canActivate: [requireLogin],
    loadComponent: () => import('./orders').then((m) => m.OrdersPage),
    title: 'Orders · Orderly',
  },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' },
];

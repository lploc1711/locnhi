import { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';
import { Caro } from './caro';

export const caroRoutes: Routes = [
  {
    path: '',
    title: 'Caro Infinite Zone · and va em',
    component: Caro,
    canActivate: [authGuard],
  },
];

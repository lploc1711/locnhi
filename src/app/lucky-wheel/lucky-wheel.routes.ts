import type { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';

export const luckyWheelRoutes: Routes = [
  {
    path: '',
    title: 'Lucky Wheel · and va em',
    canActivate: [authGuard],
    loadComponent: () => import('./lucky-wheel').then((m) => m.LuckyWheel),
  },
];

import type { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';

export const ieltsRoutes: Routes = [
  {
    path: '',
    title: 'IELTS Study · and va em',
    canActivate: [authGuard],
    loadComponent: () => import('./ielts-page/ielts-page').then((m) => m.IeltsPage),
  },
];

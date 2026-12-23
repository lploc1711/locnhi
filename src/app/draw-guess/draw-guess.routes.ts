import type { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';

export const drawGuessRoutes: Routes = [
  {
    path: '',
    title: 'Draw & Guess · and va em',
    canActivate: [authGuard],
    loadComponent: () => import('./draw-guess').then((m) => m.DrawGuess),
  },
];

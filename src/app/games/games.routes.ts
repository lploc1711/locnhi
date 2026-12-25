import type { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';

export const gamesRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Games · and va em',
    canActivate: [authGuard],
    loadComponent: () => import('./games').then(m => m.Games),
  },
  {
    path: 'party',
    loadChildren: () => import('../couple-party/party.routes').then(m => m.partyRoutes),
  },
  {
    path: 'block-blast',
    loadChildren: () => import('../heart-blocks/heart-blocks.routes').then(m => m.heartBlocksRoutes),
  },
  {
    path: 'lucky-wheel',
    loadChildren: () => import('../lucky-wheel/lucky-wheel.routes').then(m => m.luckyWheelRoutes),
  },
  {
    path: 'draw-guess',
    loadChildren: () => import('../draw-guess/draw-guess.routes').then(m => m.drawGuessRoutes),
  },
  {
    path: 'o-an-quan',
    loadChildren: () => import('../o-an-quan/o-an-quan.routes').then(m => m.oAnQuanRoutes),
  },
  {
    path: 'caro',
    loadChildren: () => import('../caro/caro.routes').then(m => m.caroRoutes),
  },
  {
    path: 'fruit-slice',
    loadChildren: () => import('../fruit-slice/fruit-slice.routes').then(m => m.fruitSliceRoutes),
  },
];

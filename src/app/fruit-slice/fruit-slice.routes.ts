import { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';
import { FruitSlice } from './fruit-slice';

export const fruitSliceRoutes: Routes = [
  {
    path: '',
    title: 'Fruit Slice Dojo · and va em',
    component: FruitSlice,
    canActivate: [authGuard],
  },
];

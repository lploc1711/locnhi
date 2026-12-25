import { Routes } from '@angular/router';
import { authGuard } from '../auth/auth.guard';
import { OAnQuan } from './o-an-quan';

export const oAnQuanRoutes: Routes = [
  {
    path: '',
    component: OAnQuan,
    canActivate: [authGuard],
  },
];

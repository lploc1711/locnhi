import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Router, type Routes } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DRAW_ROOM_CODE } from './draw-guess-data';

export const drawGuessRoutes: Routes = [
  {
    path: '',
    title: 'Ca Dao Tục Ngữ Việt Nam · and va em',
    canActivate: [
      (route) => {
        const auth = inject(AuthService);
        const router = inject(Router);
        const room = route.queryParamMap.get('room') ?? '';
        return toObservable(auth.loading).pipe(
          filter((loading) => !loading),
          take(1),
          map(() =>
            auth.user()
              ? true
              : router.createUrlTree(['/login'], {
                  queryParams: DRAW_ROOM_CODE.test(room) ? { drawRoom: room } : {},
                }),
          ),
        );
      },
    ],
    loadComponent: () => import('./draw-guess').then((m) => m.DrawGuess),
  },
];

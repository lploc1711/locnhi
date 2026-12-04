import { DOCUMENT } from '@angular/common';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { FirebaseService } from './firebase/firebase.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideAppInitializer(() => {
      const pathname = inject(DOCUMENT).location?.pathname.replace(/\/+$/, '');
      if (pathname === '/sorry-baby') return;
      void inject(FirebaseService).initializeAnalytics();
    }),
  ],
};

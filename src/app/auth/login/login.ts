import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PARTY_ROOM_CODE } from '../../couple-party/party-room-code';
import { Brand } from '../../shared/brand/brand';
import { AuthService } from '../auth.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-login',
  imports: [Brand],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  protected readonly auth = inject(AuthService);
  protected readonly opened = signal(false);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly navigationError = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect((onCleanup) => {
      if (!this.auth.loading() && this.auth.user()) {
        this.opened.set(true);
        timer = setTimeout(() => {
          void this.enterHome();
        }, 1600);
      } else {
        this.opened.set(false);
      }
      onCleanup(() => clearTimeout(timer));
    });
    destroyRef.onDestroy(() => clearTimeout(timer));
  }

  protected async enterHome(): Promise<void> {
    this.navigationError.set(false);
    try {
      const invite = this.route.snapshot.queryParamMap.get('heartRoom') ?? '';
      const party = this.route.snapshot.queryParamMap.get('partyRoom') ?? '';
      const draw = this.route.snapshot.queryParamMap.get('drawRoom') ?? '';
      const destination = PARTY_ROOM_CODE.test(party)
        ? this.router.createUrlTree(['/games', 'party'], { queryParams: { room: party } })
        : /^[0-9a-f]{24}$/.test(invite)
        ? this.router.createUrlTree(['/games', 'block-blast'], { queryParams: { room: invite } })
        : /^[0-9a-f]{24}$/.test(draw)
        ? this.router.createUrlTree(['/games', 'draw-guess'], { queryParams: { room: draw } })
        : '/home';
      if (!(await this.router.navigateByUrl(destination, { replaceUrl: true }))) {
        this.navigationError.set(true);
      }
    } catch {
      this.navigationError.set(true);
    }
  }
}

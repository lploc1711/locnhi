import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MemberLayout } from '../shared/member-layout/member-layout';

@Component({
  selector: 'app-games',
  imports: [MemberLayout, RouterLink],
  template: `
    <app-member-layout>
      <section class="games" aria-labelledby="games-title">
        <h1 id="games-title">Games</h1>
        <p>Chọn một trò để chơi cùng người ấy.</p>
        <a class="game-card" routerLink="/games/block-blast">
          <span class="mosaic" aria-hidden="true">
            @for (tile of tiles; track $index) { <i [attr.data-tile]="tile || null"></i> }
          </span>
          <span class="game-copy">
            <strong>Block Blast</strong>
            <span>Xếp khối một mình hoặc so điểm cùng người ấy.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
        <a class="game-card party-card" routerLink="/games/party">
          <span class="party-icon" aria-hidden="true">♥</span>
          <span class="game-copy">
            <strong>Couple Games</strong>
            <span>Hiểu nhau hơn hoặc thi giải đố trong phòng riêng.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
        <a class="game-card wheel-card" routerLink="/games/lucky-wheel">
          <span class="wheel-icon" aria-hidden="true"><i></i></span>
          <span class="game-copy">
            <strong>Lucky Wheel</strong>
            <span>Quay vòng chọn món ăn, hẹn hò hoặc thử thách cùng nhau.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
        <a class="game-card draw-card" routerLink="/games/draw-guess">
          <span class="draw-icon" aria-hidden="true">✎</span>
          <span class="game-copy">
            <strong>Ca Dao Tục Ngữ Việt Nam</strong>
            <span>Vẽ và đoán các câu ca dao, tục ngữ Việt Nam qua mã phòng 2 máy hoặc chuyền tay.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
        <a class="game-card oaq-card" routerLink="/games/o-an-quan">
          <span class="oaq-icon" aria-hidden="true">🪨</span>
          <span class="game-copy">
            <strong>Ô Ăn Quan</strong>
            <span>Trò chơi dân gian rải quân, ăn chuỗi — chơi online 2 người cùng người ấy hoặc đấu AI.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
        <a class="game-card caro-card" routerLink="/games/caro">
          <span class="caro-icon" aria-hidden="true">
            <span class="cx">✕</span><span class="co">○</span><span class="co">○</span><span class="cx">✕</span>
          </span>
          <span class="game-copy">
            <strong>Caro Infinite Zone</strong>
            <span>Cờ caro trên bàn cờ vô cực — tạo phòng riêng chơi online cùng người ấy hoặc đấu AI.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
        <a class="game-card fruit-card" routerLink="/games/fruit-slice">
          <span class="fruit-icon" aria-hidden="true">🍉</span>
          <span class="game-copy">
            <strong>Fruit Slice Dojo</strong>
            <span>Chém hoa quả trên nền võ đường gỗ với 3 chế độ Classic, Zen và Arcade.</span>
            <span class="launch">Chơi ngay <span aria-hidden="true">→</span></span>
          </span>
        </a>
      </section>
    </app-member-layout>
  `,
  styles: `
    .games { max-width: 640px; margin: auto; padding: clamp(30px, 7vw, 80px) 0; }
    h1 { margin: 0; line-height: 1.1; font-size: clamp(2.3rem, 8vw, 4rem); }
    p { margin: 10px 0 26px; color: var(--muted); }
    .game-card {
      display: grid; grid-template-columns: auto 1fr; align-items: center; gap: clamp(14px, 4vw, 26px);
      padding: clamp(14px, 4vw, 24px); border: 1px solid #ead3e0; border-radius: 22px;
      color: #40243c; background: #fff7fb; text-decoration: none;
      box-shadow: 0 8px 22px #54264410;
    }
    .party-card, .wheel-card, .draw-card, .oaq-card, .caro-card, .fruit-card { margin-top: 14px; }
    .party-icon, .draw-icon, .oaq-icon, .caro-icon, .fruit-icon {
      display: grid; place-items: center; width: clamp(76px, 22vw, 124px); aspect-ratio: 1;
      border-radius: 12px; color: #82395f; background: #f2dce8; font-size: clamp(2rem, 7vw, 3rem);
    }
    .draw-icon { background: #fce9d8; color: #9c4a6b; }
    .oaq-icon { background: #f1dec4; color: #6e3d19; }
    .fruit-icon { background: #6b3f22; }
    .caro-icon {
      grid-template-columns: 1fr 1fr; padding: 12px; gap: 4px; background: #fff0f6;
      border: 1px solid #efd0df; font-size: clamp(1.1rem, 3.5vw, 1.6rem); font-weight: 800;
    }
    .caro-icon .cx { color: #c92a5e; }
    .caro-icon .co { color: #1d6fa5; }
    .wheel-icon {
      display: grid; place-items: center; width: clamp(76px, 22vw, 124px); aspect-ratio: 1;
      border-radius: 12px; background: #f9eaf2;
    }
    .wheel-icon i {
      width: 68%; aspect-ratio: 1; border-radius: 50%; border: 3px solid #fff;
      box-shadow: 0 3px 10px #54264422;
      background: conic-gradient(#ef88ae 0 25%, #b89bea 25% 50%, #f5b37d 50% 75%, #78c8b5 75% 100%);
    }
    .game-card:hover { border-color: #ba6f97; }
    .game-card:focus-visible { outline: 3px solid #8851b3; outline-offset: 4px; }
    .mosaic {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px;
      width: clamp(76px, 22vw, 124px); aspect-ratio: 1;
      padding: 6px; border-radius: 12px; background: #4c304e;
    }
    .mosaic i { border-radius: 4px; background: #634364; }
    .mosaic [data-tile="1"] { background: #ef88ae; }
    .mosaic [data-tile="2"] { background: #b89bea; }
    .mosaic [data-tile="3"] { background: #f5b37d; }
    .mosaic [data-tile="4"] { background: #78c8b5; }
    .game-copy { display: grid; gap: 4px; font-size: .9rem; }
    .game-copy strong { font-size: clamp(1.25rem, 4vw, 1.75rem); }
    .launch { margin-top: 5px; color: #983762; font-weight: 750; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Games {
  protected readonly tiles = [0,1,1,0,1,1,2,2,3,0,0,2,3,3,4,4];
}

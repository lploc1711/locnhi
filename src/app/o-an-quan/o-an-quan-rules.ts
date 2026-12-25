import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'app-o-an-quan-rules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rules-backdrop" (click)="close.emit()" role="dialog" aria-modal="true" aria-label="Cách chơi Ô ăn quan">
      <div class="rules-modal" (click)="$event.stopPropagation()">
        <header class="rules-head">
          <h2>Cách chơi Ô ăn quan</h2>
          <button type="button" class="close-btn" (click)="close.emit()" aria-label="Đóng hướng dẫn">✕</button>
        </header>
        <div class="rules-body">
          <p><strong>Mục tiêu:</strong> Thu thập nhiều điểm hơn đối thủ. Mỗi <strong>quân nhỏ = 1 điểm</strong>, mỗi <strong>viên quan = 10 điểm</strong> (tổng bàn cờ có 70 điểm).</p>
          <ul>
            <li><strong>Chọn ô &amp; hướng rải:</strong> Tới lượt mình, chọn 1 trong 5 ô dân có quân ở hàng của bạn rồi chọn rải sang <strong>Trái</strong> hoặc <strong>Phải</strong>.</li>
            <li><strong>Bốc tiếp (Rải truyền):</strong> Nếu ô tiếp theo sau viên cuối cùng là <em>ô dân</em> có quân, tự động bốc toàn bộ quân ở ô đó và rải tiếp cùng chiều.</li>
            <li><strong>Gặp Ô quan:</strong> Nếu ô tiếp theo là <em>Ô quan</em> còn quân, lượt chơi dừng lại (không được bốc Ô quan để rải tiếp).</li>
            <li><strong>Ăn quân &amp; Ăn liên tiếp:</strong> Nếu ô tiếp theo <em>trống</em> và ô ngay sau nó có quân (dân hoặc quan), bạn được ăn toàn bộ số quân đó! Nếu sau ô vừa ăn lại là 1 ô trống rồi đến ô có quân, tiếp tục ăn chuỗi liên hoàn.</li>
            <li><strong>Dừng khi gặp 2 ô trống:</strong> Nếu có 2 ô trống liên tiếp, lượt chơi kết thúc.</li>
            <li><strong>Hết dân (Vay quân):</strong> Đầu lượt, nếu cả 5 ô dân của bạn đều trống, hệ thống lấy 5 quân từ điểm của bạn (hoặc vay từ đối thủ nếu chưa đủ 5) để rải lại 1 quân vào mỗi ô.</li>
            <li><strong>Kết thúc ván:</strong> Ván đấu kết thúc ngay khi <strong>cả 2 Ô quan đều trống</strong>. Số quân còn lại trên hàng của ai thuộc về người đó.</li>
          </ul>
        </div>
      </div>
    </div>
  `,
  styles: `
    .rules-backdrop {
      position: fixed; inset: 0; z-index: 40;
      display: grid; place-items: center; padding: 16px;
      background: rgba(34, 20, 12, 0.56); backdrop-filter: blur(3px);
    }
    .rules-modal {
      width: min(560px, 100%); max-height: 85vh; overflow: auto;
      padding: 20px 22px; border-radius: 18px;
      background: #fdf6e9; color: #3a2314; border: 2px solid #c99b63;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.28);
    }
    .rules-head {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      margin-bottom: 12px; border-bottom: 1px solid #e3cba8; padding-bottom: 10px;
    }
    h2 { margin: 0; font-size: 1.25rem; color: #5b3116; }
    .close-btn {
      width: 34px; height: 34px; border-radius: 50%; border: 1px solid #c99b63;
      background: #f5e5cc; color: #5b3116; font-weight: 700; cursor: pointer;
    }
    .rules-body { font-size: 0.94rem; line-height: 1.55; }
    .rules-body p { margin: 0 0 10px; }
    .rules-body ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; }
  `,
})
export class OAnQuanRules {
  readonly close = output<void>();
}

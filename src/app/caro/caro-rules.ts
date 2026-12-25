import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'app-caro-rules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="rules-backdrop"
      (click)="close.emit()"
      role="dialog"
      aria-modal="true"
      aria-label="Luật chơi Caro Infinite Zone"
    >
      <div class="rules-modal" (click)="$event.stopPropagation()">
        <header class="rules-head">
          <h2>Luật chơi Caro Infinite Zone</h2>
          <button
            type="button"
            class="close-btn"
            (click)="close.emit()"
            aria-label="Đóng hướng dẫn"
          >
            ✕
          </button>
        </header>
        <div class="rules-body">
          <p>
            <strong>Mục tiêu:</strong> Tạo thành một hàng <strong>5 quân liên tiếp</strong> (ngang,
            dọc hoặc chéo) trên bàn cờ <strong>vô cực</strong> không có biên giới.
          </p>
          <ul>
            <li>
              <strong>Bàn cờ vô cực (Infinite Zone):</strong> Khung nét đứt bao quanh vùng chiến sự
              tự động mở rộng theo từng nước đi. Tọa độ có thể đi đến cả số âm lẫn số dương.
            </li>
            <li>
              <strong>Luật Chặn 2 đầu (mặc định):</strong> Hàng đúng 5 quân bị đối thủ chặn kín cả 2
              đầu (ví dụ: <code>O X X X X X O</code>) sẽ <em>không thắng</em>. Hàng 6 quân liên tiếp
              hoặc còn hở ít nhất 1 đầu đều thắng.
            </li>
            <li>
              <strong>Luật Tự do:</strong> Chỉ cần đủ 5 quân liên tiếp trở lên là thắng, kể cả bị
              chặn 2 đầu.
            </li>
            <li>
              <strong>Di chuyển &amp; thu phóng:</strong> Kéo chuột / vuốt 1 ngón để di chuyển; cuộn
              chuột hoặc chụm 2 ngón để phóng to/thu nhỏ; bấm lên bản đồ nhỏ ở góc trái dưới để nhảy
              nhanh tới vùng đó.
            </li>
            <li>
              <strong>Phím tắt:</strong> <code>Arrow/WASD</code> di chuyển con trỏ,
              <code>Enter/Space</code> đặt quân, <code>+/-</code> phóng to/thu nhỏ,
              <code>C</code> về tâm, <code>Z</code> đi lại.
            </li>
          </ul>
        </div>
      </div>
    </div>
  `,
  styles: `
    .rules-backdrop {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: grid;
      place-items: center;
      padding: 16px;
      background: rgba(45, 22, 36, 0.54);
      backdrop-filter: blur(3px);
    }
    .rules-modal {
      width: min(560px, 100%);
      max-height: 85vh;
      overflow: auto;
      padding: 20px 22px;
      border-radius: 20px;
      background: #fff8fb;
      color: #40243c;
      border: 2px solid #e6c6d8;
      box-shadow: 0 20px 48px rgba(64, 36, 60, 0.25);
    }
    .rules-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
      border-bottom: 1px solid #efd5e2;
      padding-bottom: 10px;
    }
    h2 {
      margin: 0;
      font-size: 1.25rem;
      color: #7d254c;
    }
    .close-btn {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid #e2bdd0;
      background: #fcebf2;
      color: #7d254c;
      font-weight: 700;
      cursor: pointer;
    }
    .rules-body {
      font-size: 0.94rem;
      line-height: 1.58;
    }
    .rules-body p {
      margin: 0 0 10px;
    }
    .rules-body ul {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 8px;
    }
    code {
      padding: 1px 5px;
      border-radius: 5px;
      background: #f5dfea;
      color: #7c244b;
      font-size: 0.85em;
    }
  `,
})
export class CaroRules {
  readonly close = output<void>();
}

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { MemberLayout } from '../shared/member-layout/member-layout';
import {
  MAX_ITEMS,
  MAX_LABEL_LENGTH,
  MIN_ITEMS,
  WHEEL_PRESETS,
  buildSlices,
  pickSpinTarget,
  shuffleItems,
} from './wheel';

interface SavedWheelState {
  presetId: string;
  items: string[];
  removeWinner: boolean;
}

@Component({
  selector: 'app-lucky-wheel',
  imports: [FormsModule, MemberLayout, RouterLink],
  templateUrl: './lucky-wheel.html',
  styleUrl: './lucky-wheel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LuckyWheel {
  private readonly auth = inject(AuthService);
  private spinTimer?: ReturnType<typeof setTimeout>;

  protected readonly minItems = MIN_ITEMS;
  protected readonly maxItems = MAX_ITEMS;
  protected readonly maxLabelLength = MAX_LABEL_LENGTH;
  protected readonly presets = WHEEL_PRESETS;
  protected readonly presetId = signal<string>(WHEEL_PRESETS[0].id);
  protected readonly items = signal<string[]>([...WHEEL_PRESETS[0].items]);
  protected readonly newItem = signal('');
  protected readonly rotation = signal(0);
  protected readonly spinning = signal(false);
  protected readonly winner = signal<string | null>(null);
  protected readonly history = signal<string[]>([]);
  protected readonly removeWinner = signal(false);
  protected readonly notice = signal('');
  protected readonly slices = computed(() => buildSlices(this.items()));
  protected readonly canSpin = computed(
    () => !this.spinning() && this.items().length >= MIN_ITEMS,
  );
  protected readonly reducedMotion = signal(
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false,
  );

  constructor() {
    this.restore();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.spinTimer));
  }

  protected selectPreset(id: string): void {
    if (this.spinning()) return;
    const preset = this.presets.find((item) => item.id === id);
    if (!preset) return;
    this.presetId.set(preset.id);
    this.items.set([...preset.items]);
    this.winner.set(null);
    this.notice.set('');
    this.persist();
  }

  protected addItem(): void {
    if (this.spinning()) return;
    const label = this.newItem().trim().slice(0, MAX_LABEL_LENGTH);
    if (!label) {
      this.notice.set('Hãy nhập nội dung lựa chọn trước khi thêm.');
      return;
    }
    if (this.items().length >= MAX_ITEMS) {
      this.notice.set(`Vòng quay tối đa ${MAX_ITEMS} lựa chọn.`);
      return;
    }
    this.items.update((list) => [...list, label]);
    this.newItem.set('');
    this.notice.set('');
    this.persist();
  }

  protected removeItem(index: number): void {
    if (this.spinning()) return;
    if (this.items().length <= MIN_ITEMS) {
      this.notice.set(`Cần ít nhất ${MIN_ITEMS} lựa chọn để quay.`);
      return;
    }
    this.items.update((list) => list.filter((_, i) => i !== index));
    this.notice.set('');
    this.persist();
  }

  protected shuffle(): void {
    if (this.spinning()) return;
    this.items.update((list) => shuffleItems(list));
    this.winner.set(null);
    this.notice.set('');
    this.persist();
  }

  protected resetPreset(): void {
    if (this.spinning()) return;
    const preset = this.presets.find((item) => item.id === this.presetId()) ?? this.presets[0];
    this.presetId.set(preset.id);
    this.items.set([...preset.items]);
    this.winner.set(null);
    this.notice.set('');
    this.persist();
  }

  protected toggleRemoveWinner(checked: boolean): void {
    this.removeWinner.set(checked);
    this.persist();
  }

  protected spin(): void {
    if (!this.canSpin()) return;
    const currentItems = this.items();
    const randomValues = crypto.getRandomValues(new Uint32Array(2));
    const r1 = randomValues[0] / 4294967296;
    const r2 = randomValues[1] / 4294967296;
    const { index, nextRotation } = pickSpinTarget(this.rotation(), currentItems.length, r1, r2);
    const chosen = currentItems[index];

    this.spinning.set(true);
    this.winner.set(null);
    this.notice.set('');
    this.rotation.set(nextRotation);

    clearTimeout(this.spinTimer);
    this.spinTimer = setTimeout(
      () => {
        this.spinning.set(false);
        this.winner.set(chosen);
        this.history.update((list) => [chosen, ...list].slice(0, 8));
        if (this.removeWinner() && this.items().length > MIN_ITEMS) {
          this.items.update((list) => list.filter((_, i) => i !== index));
          this.persist();
        }
      },
      this.reducedMotion() ? 0 : 4200,
    );
  }

  private storageKey(): string {
    const uid = this.auth.user()?.uid ?? '';
    return `locnhi:lucky-wheel:${uid || 'guest'}`;
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<SavedWheelState>;
      if (typeof saved.presetId === 'string' && this.presets.some((p) => p.id === saved.presetId)) {
        this.presetId.set(saved.presetId);
      }
      if (Array.isArray(saved.items)) {
        const clean = saved.items
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, MAX_LABEL_LENGTH))
          .slice(0, MAX_ITEMS);
        if (clean.length >= MIN_ITEMS) this.items.set(clean);
      }
      if (typeof saved.removeWinner === 'boolean') {
        this.removeWinner.set(saved.removeWinner);
      }
    } catch {
      // Ignore malformed or unavailable storage.
    }
  }

  private persist(): void {
    try {
      const payload: SavedWheelState = {
        presetId: this.presetId(),
        items: this.items(),
        removeWinner: this.removeWinner(),
      };
      localStorage.setItem(this.storageKey(), JSON.stringify(payload));
    } catch {
      // Ignore storage failures in restricted browsers.
    }
  }
}

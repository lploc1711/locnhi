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
  MAX_CUSTOM_WHEELS,
  MAX_ITEMS,
  MAX_LABEL_LENGTH,
  MAX_WHEEL_NAME_LENGTH,
  MIN_ITEMS,
  WHEEL_PRESETS,
  type WheelPreset,
  buildSlices,
  parseWheelItems,
  pickSpinTarget,
  sanitizeCustomWheels,
  shuffleItems,
} from './wheel';

interface SavedWheelState {
  presetId: string;
  items: string[];
  removeWinner: boolean;
  customWheels?: WheelPreset[];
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
  protected readonly maxCustomWheels = MAX_CUSTOM_WHEELS;
  protected readonly maxWheelNameLength = MAX_WHEEL_NAME_LENGTH;
  protected readonly presets = WHEEL_PRESETS;
  protected readonly customWheels = signal<WheelPreset[]>([]);
  protected readonly presetId = signal<string>(WHEEL_PRESETS[0].id);
  protected readonly items = signal<string[]>([...WHEEL_PRESETS[0].items]);
  protected readonly newItem = signal('');
  protected readonly editorOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly draftName = signal('');
  protected readonly draftItemsText = signal('');
  protected readonly rotation = signal(0);
  protected readonly spinning = signal(false);
  protected readonly winner = signal<string | null>(null);
  protected readonly history = signal<string[]>([]);
  protected readonly removeWinner = signal(false);
  protected readonly notice = signal('');
  protected readonly activeCustomWheel = computed(
    () => this.customWheels().find((wheel) => wheel.id === this.presetId()) ?? null,
  );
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
    const preset =
      this.presets.find((item) => item.id === id) ??
      this.customWheels().find((item) => item.id === id);
    if (!preset) return;
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.presetId.set(preset.id);
    this.items.set([...preset.items]);
    this.winner.set(null);
    this.notice.set('');
    this.persist();
  }

  protected openNewCustomWheel(fromCurrent = false): void {
    if (this.spinning()) return;
    if (this.customWheels().length >= MAX_CUSTOM_WHEELS) {
      this.notice.set(`Tối đa ${MAX_CUSTOM_WHEELS} vòng quay tự tạo.`);
      return;
    }
    this.editingId.set(null);
    this.draftName.set('');
    this.draftItemsText.set(fromCurrent ? this.items().join('\n') : '');
    this.editorOpen.set(true);
    this.notice.set('');
  }

  protected openEditCustomWheel(): void {
    if (this.spinning()) return;
    const current = this.activeCustomWheel();
    if (!current) return;
    this.editingId.set(current.id);
    this.draftName.set(current.label);
    this.draftItemsText.set(this.items().join('\n'));
    this.editorOpen.set(true);
    this.notice.set('');
  }

  protected cancelCustomEditor(): void {
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.notice.set('');
  }

  protected saveCustomWheel(): void {
    if (this.spinning()) return;
    const name = this.draftName().trim().slice(0, MAX_WHEEL_NAME_LENGTH);
    if (!name) {
      this.notice.set('Hãy nhập tên cho vòng quay.');
      return;
    }
    const parsed = parseWheelItems(this.draftItemsText());
    if (parsed.length < MIN_ITEMS) {
      this.notice.set(`Nhập ít nhất ${MIN_ITEMS} lựa chọn (mỗi dòng một lựa chọn).`);
      return;
    }
    const editing = this.editingId();
    let targetId: string;
    if (editing) {
      targetId = editing;
      this.customWheels.update((list) =>
        list.map((wheel) =>
          wheel.id === editing ? { id: editing, label: name, items: parsed } : wheel,
        ),
      );
    } else {
      if (this.customWheels().length >= MAX_CUSTOM_WHEELS) {
        this.notice.set(`Tối đa ${MAX_CUSTOM_WHEELS} vòng quay tự tạo.`);
        return;
      }
      targetId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      this.customWheels.update((list) => [...list, { id: targetId, label: name, items: parsed }]);
    }
    this.presetId.set(targetId);
    this.items.set(parsed);
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.winner.set(null);
    this.notice.set('');
    this.persist();
  }

  protected deleteCustomWheel(): void {
    if (this.spinning()) return;
    const current = this.activeCustomWheel();
    if (!current) return;
    this.customWheels.update((list) => list.filter((wheel) => wheel.id !== current.id));
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.presetId.set(this.presets[0].id);
    this.items.set([...this.presets[0].items]);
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
    this.syncActiveCustomWheel();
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
    this.syncActiveCustomWheel();
    this.persist();
  }

  protected shuffle(): void {
    if (this.spinning()) return;
    this.items.update((list) => shuffleItems(list));
    this.winner.set(null);
    this.notice.set('');
    this.syncActiveCustomWheel();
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
          this.syncActiveCustomWheel();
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

  private syncActiveCustomWheel(): void {
    const active = this.activeCustomWheel();
    if (!active) return;
    const nextItems = [...this.items()];
    this.customWheels.update((list) =>
      list.map((wheel) => (wheel.id === active.id ? { ...wheel, items: nextItems } : wheel)),
    );
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<SavedWheelState>;
      const custom = sanitizeCustomWheels(saved.customWheels);
      this.customWheels.set(custom);
      if (
        typeof saved.presetId === 'string' &&
        (this.presets.some((p) => p.id === saved.presetId) ||
          custom.some((p) => p.id === saved.presetId))
      ) {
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
        customWheels: this.customWheels(),
      };
      localStorage.setItem(this.storageKey(), JSON.stringify(payload));
    } catch {
      // Ignore storage failures in restricted browsers.
    }
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WRITING_PROMPTS, countWords } from '../ielts-data';
import { IeltsStorageService } from '../ielts-storage.service';

@Component({
  selector: 'app-writing-lab',
  imports: [FormsModule],
  templateUrl: './writing-lab.html',
  styleUrl: './writing-lab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WritingLab {
  protected readonly store = inject(IeltsStorageService);
  protected readonly prompts = WRITING_PROMPTS;
  protected readonly selectedId = signal<string>(WRITING_PROMPTS[0].id);
  protected readonly showOutline = signal(true);
  protected readonly secondsLeft = signal(0);
  protected readonly timerRunning = signal(false);
  private intervalId?: ReturnType<typeof setInterval>;

  protected readonly currentPrompt = computed(
    () => this.prompts.find((item) => item.id === this.selectedId()) ?? this.prompts[0],
  );

  protected readonly draft = computed(
    () => this.store.writingDrafts()[this.currentPrompt().id] ?? '',
  );

  protected readonly wordCount = computed(() => countWords(this.draft()));

  protected readonly paragraphCount = computed(() => {
    const trimmed = this.draft().trim();
    return trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
  });

  protected readonly progressPercent = computed(() =>
    Math.min(100, Math.round((this.wordCount() / this.currentPrompt().minWords) * 100)),
  );

  protected readonly meetsWordTarget = computed(
    () => this.wordCount() >= this.currentPrompt().minWords,
  );

  protected readonly formattedTime = computed(() => {
    const total = this.secondsLeft();
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  protected selectPrompt(id: string): void {
    this.clearTimer();
    this.secondsLeft.set(0);
    this.selectedId.set(id);
  }

  protected updateDraft(value: string): void {
    this.store.saveWritingDraft(this.currentPrompt().id, value);
  }

  protected insertLinker(linker: string): void {
    const clean = linker.trim();
    const current = this.draft();
    const separator = !current || current.endsWith(' ') || current.endsWith('\n') ? '' : ' ';
    this.updateDraft(`${current}${separator}${clean} `);
  }

  protected linkerUsed(linker: string): boolean {
    return this.draft().toLowerCase().includes(linker.trim().toLowerCase());
  }

  protected startTimer(): void {
    if (this.timerRunning()) return;
    if (this.secondsLeft() <= 0) {
      this.secondsLeft.set(this.currentPrompt().minutes * 60);
    }
    this.timerRunning.set(true);
    this.intervalId = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.clearTimer();
        return;
      }
      this.secondsLeft.set(next);
    }, 1000);
  }

  protected pauseTimer(): void {
    this.clearTimer();
  }

  protected resetTimer(): void {
    this.clearTimer();
    this.secondsLeft.set(0);
  }

  private clearTimer(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    this.timerRunning.set(false);
  }
}

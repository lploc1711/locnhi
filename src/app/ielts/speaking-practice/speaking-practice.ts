import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SPEAKING_PROMPTS } from '../ielts-data';
import { IeltsStorageService } from '../ielts-storage.service';

@Component({
  selector: 'app-speaking-practice',
  imports: [FormsModule],
  templateUrl: './speaking-practice.html',
  styleUrl: './speaking-practice.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpeakingPractice {
  protected readonly store = inject(IeltsStorageService);
  protected readonly partFilter = signal<0 | 1 | 2 | 3>(0);
  protected readonly index = signal(0);
  protected readonly secondsLeft = signal(0);
  protected readonly timerLabel = signal('');
  protected readonly timerRunning = signal(false);
  private intervalId?: ReturnType<typeof setInterval>;

  protected readonly filteredPrompts = computed(() => {
    const part = this.partFilter();
    return part === 0 ? SPEAKING_PROMPTS : SPEAKING_PROMPTS.filter((item) => item.part === part);
  });

  protected readonly safeIndex = computed(() => {
    const list = this.filteredPrompts();
    return list.length ? Math.min(this.index(), list.length - 1) : 0;
  });

  protected readonly currentPrompt = computed(() => {
    const list = this.filteredPrompts();
    return list.length ? list[this.safeIndex()] : SPEAKING_PROMPTS[0];
  });

  protected readonly currentNote = computed(
    () => this.store.speakingNotes()[this.currentPrompt().id] ?? '',
  );

  protected readonly isPracticed = computed(() =>
    this.store.practicedSpeakingIds().includes(this.currentPrompt().id),
  );

  protected readonly formattedTime = computed(() => {
    const total = this.secondsLeft();
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  protected selectPart(part: 0 | 1 | 2 | 3): void {
    this.stopTimer();
    this.partFilter.set(part);
    this.index.set(0);
  }

  protected step(delta: number): void {
    const list = this.filteredPrompts();
    if (!list.length) return;
    this.stopTimer();
    this.index.set(((this.safeIndex() + delta) % list.length + list.length) % list.length);
  }

  protected pickRandom(): void {
    const list = this.filteredPrompts();
    if (list.length <= 1) return;
    this.stopTimer();
    let next = Math.floor(Math.random() * list.length);
    if (next === this.safeIndex()) next = (next + 1) % list.length;
    this.index.set(next);
  }

  protected startTimer(seconds: number, label: string): void {
    this.stopTimer();
    this.secondsLeft.set(seconds);
    this.timerLabel.set(label);
    this.timerRunning.set(true);
    this.intervalId = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.stopTimer(false);
        return;
      }
      this.secondsLeft.set(next);
    }, 1000);
  }

  protected stopTimer(resetClock = true): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    this.timerRunning.set(false);
    if (resetClock) {
      this.secondsLeft.set(0);
      this.timerLabel.set('');
    }
  }

  protected updateNote(note: string): void {
    this.store.saveSpeakingNote(this.currentPrompt().id, note);
  }

  protected togglePracticed(): void {
    this.store.toggleSpeakingPracticed(this.currentPrompt().id);
  }
}

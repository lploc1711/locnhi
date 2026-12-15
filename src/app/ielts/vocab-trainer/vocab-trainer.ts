import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  VOCAB_TOPICS,
  type VocabQuizQuestion,
  type VocabTopic,
  buildVocabQuiz,
} from '../ielts-data';
import { IeltsStorageService } from '../ielts-storage.service';

@Component({
  selector: 'app-vocab-trainer',
  imports: [FormsModule],
  templateUrl: './vocab-trainer.html',
  styleUrl: './vocab-trainer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VocabTrainer {
  protected readonly store = inject(IeltsStorageService);
  protected readonly topics = VOCAB_TOPICS;

  protected readonly topic = signal<VocabTopic>('all');
  protected readonly unmasteredOnly = signal(false);
  protected readonly mode = signal<'flashcard' | 'quiz' | 'add'>('flashcard');
  protected readonly index = signal(0);
  protected readonly flipped = signal(false);

  protected readonly quizQuestion = signal<VocabQuizQuestion | null>(null);
  protected readonly quizChoice = signal<number | null>(null);
  protected readonly quizScore = signal(0);
  protected readonly quizAnswered = signal(0);
  private quizCursor = 0;

  protected readonly draftWord = signal('');
  protected readonly draftPos = signal('');
  protected readonly draftMeaning = signal('');
  protected readonly draftExample = signal('');
  protected readonly formNotice = signal('');

  protected readonly filteredCards = computed(() => {
    const selectedTopic = this.topic();
    const hideMastered = this.unmasteredOnly();
    const mastered = new Set(this.store.masteredIds());
    return this.store.allVocab().filter((card) => {
      if (selectedTopic !== 'all' && card.topic !== selectedTopic) return false;
      if (hideMastered && mastered.has(card.id)) return false;
      return true;
    });
  });

  protected readonly safeIndex = computed(() => {
    const list = this.filteredCards();
    if (!list.length) return 0;
    return Math.min(this.index(), list.length - 1);
  });

  protected readonly currentCard = computed(() => {
    const list = this.filteredCards();
    return list.length ? list[this.safeIndex()] : null;
  });

  protected selectTopic(id: VocabTopic): void {
    this.topic.set(id);
    this.index.set(0);
    this.flipped.set(false);
  }

  protected toggleUnmastered(checked: boolean): void {
    this.unmasteredOnly.set(checked);
    this.index.set(0);
    this.flipped.set(false);
  }

  protected setMode(next: 'flashcard' | 'quiz' | 'add'): void {
    this.mode.set(next);
    this.formNotice.set('');
    if (next === 'quiz' && !this.quizQuestion()) {
      this.nextQuiz();
    }
  }

  protected flip(): void {
    this.flipped.update((v) => !v);
  }

  protected step(delta: number): void {
    const total = this.filteredCards().length;
    if (!total) return;
    this.index.set(((this.safeIndex() + delta) % total + total) % total);
    this.flipped.set(false);
  }

  protected toggleMastered(id: string): void {
    this.store.toggleMastered(id);
  }

  protected deleteCustom(id: string): void {
    this.store.removeCustomWord(id);
    this.flipped.set(false);
  }

  protected nextQuiz(): void {
    const pool = this.filteredCards().length >= 4 ? this.filteredCards() : this.store.allVocab();
    this.quizQuestion.set(buildVocabQuiz(pool, this.quizCursor++));
    this.quizChoice.set(null);
  }

  protected answerQuiz(choiceIndex: number): void {
    const current = this.quizQuestion();
    if (!current || this.quizChoice() !== null) return;
    this.quizChoice.set(choiceIndex);
    this.quizAnswered.update((n) => n + 1);
    if (choiceIndex === current.correctIndex) {
      this.quizScore.update((n) => n + 1);
    }
  }

  protected saveCustomWord(): void {
    const word = this.draftWord().trim();
    const meaningVi = this.draftMeaning().trim();
    if (!word || !meaningVi) {
      this.formNotice.set('Hãy nhập cả từ tiếng Anh và nghĩa tiếng Việt.');
      return;
    }
    const created = this.store.addCustomWord({
      word,
      pos: this.draftPos(),
      meaningVi,
      example: this.draftExample(),
    });
    if (!created) {
      this.formNotice.set('Không thể lưu từ mới (đã đạt giới hạn 100 từ).');
      return;
    }
    this.draftWord.set('');
    this.draftPos.set('');
    this.draftMeaning.set('');
    this.draftExample.set('');
    this.formNotice.set('');
    this.topic.set('custom');
    this.index.set(0);
    this.flipped.set(false);
    this.mode.set('flashcard');
  }
}

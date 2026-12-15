import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { IELTS_VOCAB, TARGET_BANDS, type VocabCard } from './ielts-data';

interface PersistedIeltsState {
  targetBand: number;
  masteredIds: string[];
  customVocab: VocabCard[];
  practicedSpeakingIds: string[];
  speakingNotes: Record<string, string>;
  writingDrafts: Record<string, string>;
}

const MAX_CUSTOM_VOCAB = 100;

@Injectable({ providedIn: 'root' })
export class IeltsStorageService {
  private readonly auth = inject(AuthService);
  private loadedKey = '';

  readonly targetBand = signal<number>(7.0);
  readonly masteredIds = signal<string[]>([]);
  readonly customVocab = signal<VocabCard[]>([]);
  readonly practicedSpeakingIds = signal<string[]>([]);
  readonly speakingNotes = signal<Record<string, string>>({});
  readonly writingDrafts = signal<Record<string, string>>({});

  readonly allVocab = computed<readonly VocabCard[]>(() => [
    ...this.customVocab(),
    ...IELTS_VOCAB,
  ]);
  readonly masteredCount = computed(() => {
    const validIds = new Set(this.allVocab().map((card) => card.id));
    return this.masteredIds().filter((id) => validIds.has(id)).length;
  });
  readonly practicedSpeakingCount = computed(() => this.practicedSpeakingIds().length);
  readonly writingDraftCount = computed(
    () => Object.values(this.writingDrafts()).filter((draft) => draft.trim().length > 0).length,
  );

  constructor() {
    effect(() => {
      const uid = this.auth.user()?.uid ?? 'guest';
      const key = `locnhi:ielts:${uid || 'guest'}`;
      if (key !== this.loadedKey) {
        this.loadedKey = key;
        this.restore(key);
      }
    });
  }

  setTargetBand(band: number): void {
    if (!TARGET_BANDS.includes(band)) return;
    this.targetBand.set(band);
    this.persist();
  }

  toggleMastered(cardId: string): void {
    this.masteredIds.update((ids) =>
      ids.includes(cardId) ? ids.filter((id) => id !== cardId) : [...ids, cardId],
    );
    this.persist();
  }

  isMastered(cardId: string): boolean {
    return this.masteredIds().includes(cardId);
  }

  addCustomWord(input: {
    word: string;
    phonetic?: string;
    pos?: string;
    meaningVi: string;
    example?: string;
  }): VocabCard | null {
    const word = input.word.trim().slice(0, 60);
    const meaningVi = input.meaningVi.trim().slice(0, 120);
    if (!word || !meaningVi || this.customVocab().length >= MAX_CUSTOM_VOCAB) return null;

    const card: VocabCard = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      word,
      phonetic: (input.phonetic ?? '').trim().slice(0, 40),
      pos: (input.pos ?? '').trim().slice(0, 20) || 'vocab',
      band: 'Custom',
      topic: 'custom',
      meaningVi,
      definitionEn: meaningVi,
      example:
        (input.example ?? '').trim().slice(0, 220) ||
        `Try using "${word}" in your next IELTS Speaking or Writing answer.`,
      synonyms: [],
    };
    this.customVocab.update((list) => [card, ...list]);
    this.persist();
    return card;
  }

  removeCustomWord(id: string): void {
    if (!id.startsWith('custom-')) return;
    this.customVocab.update((list) => list.filter((item) => item.id !== id));
    this.masteredIds.update((ids) => ids.filter((item) => item !== id));
    this.persist();
  }

  toggleSpeakingPracticed(promptId: string): void {
    this.practicedSpeakingIds.update((ids) =>
      ids.includes(promptId) ? ids.filter((id) => id !== promptId) : [...ids, promptId],
    );
    this.persist();
  }

  saveSpeakingNote(promptId: string, note: string): void {
    this.speakingNotes.update((map) => ({ ...map, [promptId]: note.slice(0, 1200) }));
    this.persist();
  }

  saveWritingDraft(promptId: string, text: string): void {
    this.writingDrafts.update((map) => ({ ...map, [promptId]: text.slice(0, 8000) }));
    this.persist();
  }

  private restore(key: string): void {
    this.targetBand.set(7.0);
    this.masteredIds.set([]);
    this.customVocab.set([]);
    this.practicedSpeakingIds.set([]);
    this.speakingNotes.set({});
    this.writingDrafts.set({});

    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedIeltsState>;
      if (typeof parsed.targetBand === 'number' && TARGET_BANDS.includes(parsed.targetBand)) {
        this.targetBand.set(parsed.targetBand);
      }
      if (Array.isArray(parsed.masteredIds)) {
        this.masteredIds.set(
          parsed.masteredIds.filter((id): id is string => typeof id === 'string').slice(0, 500),
        );
      }
      if (Array.isArray(parsed.customVocab)) {
        const cleanCustom = parsed.customVocab
          .filter(
            (item): item is VocabCard =>
              !!item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              item.id.startsWith('custom-') &&
              typeof item.word === 'string' &&
              item.word.trim().length > 0 &&
              typeof item.meaningVi === 'string' &&
              item.meaningVi.trim().length > 0,
          )
          .slice(0, MAX_CUSTOM_VOCAB)
          .map((item) => ({
            ...item,
            topic: 'custom' as const,
            synonyms: Array.isArray(item.synonyms) ? item.synonyms : [],
          }));
        this.customVocab.set(cleanCustom);
      }
      if (Array.isArray(parsed.practicedSpeakingIds)) {
        this.practicedSpeakingIds.set(
          parsed.practicedSpeakingIds
            .filter((id): id is string => typeof id === 'string')
            .slice(0, 200),
        );
      }
      if (parsed.speakingNotes && typeof parsed.speakingNotes === 'object') {
        const cleanNotes: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed.speakingNotes)) {
          if (typeof v === 'string') cleanNotes[k] = v.slice(0, 1200);
        }
        this.speakingNotes.set(cleanNotes);
      }
      if (parsed.writingDrafts && typeof parsed.writingDrafts === 'object') {
        const cleanDrafts: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed.writingDrafts)) {
          if (typeof v === 'string') cleanDrafts[k] = v.slice(0, 8000);
        }
        this.writingDrafts.set(cleanDrafts);
      }
    } catch {
      // Ignore malformed or unavailable storage.
    }
  }

  private persist(): void {
    if (!this.loadedKey) return;
    try {
      const payload: PersistedIeltsState = {
        targetBand: this.targetBand(),
        masteredIds: this.masteredIds(),
        customVocab: this.customVocab(),
        practicedSpeakingIds: this.practicedSpeakingIds(),
        speakingNotes: this.speakingNotes(),
        writingDrafts: this.writingDrafts(),
      };
      localStorage.setItem(this.loadedKey, JSON.stringify(payload));
    } catch {
      // Ignore storage errors in restricted browsers.
    }
  }
}

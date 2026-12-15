import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../auth/auth.service';
import { IeltsPage } from './ielts-page';

describe('IeltsPage', () => {
  const storageKey = 'locnhi:ielts:ielts-user';

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({
      imports: [IeltsPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'ielts-user', displayName: 'Learner' }),
            loading: signal(false),
            busy: signal(false),
            error: signal(null),
            signOut: vi.fn(),
          },
        },
      ],
    });
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

  function buttonByText(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.trim().includes(text),
    ) as HTMLButtonElement | undefined;
  }

  it('flips flashcards, tracks mastered vocabulary, adds custom words, and runs quizzes', async () => {
    const fixture = TestBed.createComponent(IeltsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toBe('IELTS Study Corner');
    expect(element.querySelector('.meaning-box')).toBeNull();

    buttonByText(element, 'Lật nghĩa')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.meaning-box')).toBeTruthy();

    buttonByText(element, 'Đánh dấu đã thuộc')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.stats')?.textContent).toContain('Từ đã thuộc: 1/');

    // Add a custom IELTS vocabulary word.
    buttonByText(element, '+ Thêm từ')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const wordInput = element.querySelector('#vocab-word') as HTMLInputElement;
    const meaningInput = element.querySelector('#vocab-meaning') as HTMLInputElement;
    wordInput.value = 'indispensable';
    wordInput.dispatchEvent(new Event('input'));
    meaningInput.value = 'không thể thiếu';
    meaningInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (element.querySelector('.add-word-form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('.flashcard h3')?.textContent).toBe('indispensable');
    expect(localStorage.getItem(storageKey)).toContain('indispensable');

    // Switch to quiz mode and answer a question.
    buttonByText(element, 'Trắc nghiệm')!.click();
    fixture.detectChanges();
    const firstOption = element.querySelector('.quiz-option') as HTMLButtonElement;
    expect(firstOption).toBeTruthy();
    firstOption.click();
    fixture.detectChanges();
    expect(element.querySelector('.quiz-feedback')).toBeTruthy();
  });

  it('switches across Speaking, Writing, and Band Calculator tabs and saves writing drafts', async () => {
    const fixture = TestBed.createComponent(IeltsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    // Speaking tab
    buttonByText(element, 'Speaking Cue Cards')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    buttonByText(element, 'Đánh dấu đã luyện')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.stats')?.textContent).toContain('Speaking: 1/');

    // Writing tab
    buttonByText(element, 'Writing Practice')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const essay = element.querySelector('#writing-essay') as HTMLTextAreaElement;
    essay.value = 'Remote work offers tremendous flexibility for employees.';
    essay.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (element.querySelector('.linker-chip') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(element.querySelector('.word-stats')?.textContent).toContain('8 / 250 từ');
    expect(localStorage.getItem(storageKey)).toContain('tremendous flexibility');

    // Band calculator tab
    buttonByText(element, 'Tính điểm Band')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    // Default bands: L 7.0, R 7.0, W 6.5, S 6.5 -> average 6.75 -> Overall 7.0
    expect(element.querySelector('.overall-score')?.textContent?.trim()).toBe('7.0');
  });
});

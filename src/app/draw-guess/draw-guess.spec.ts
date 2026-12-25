import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { DrawGuess } from './draw-guess';
import { DrawGuessRoomService } from './draw-guess-room.service';

describe('DrawGuess Pass & Play', () => {
  const favKey = 'locnhi:draw-guess:favorites:dg-user';

  beforeEach(() => {
    localStorage.removeItem(favKey);
    TestBed.configureTestingModule({
      imports: [DrawGuess],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'dg-user', displayName: 'Couple' }),
            loading: signal(false),
            busy: signal(false),
            error: signal(null),
            signOut: vi.fn(),
          },
        },
        {
          provide: DrawGuessRoomService,
          useValue: {
            connection: vi.fn((cb: (online: boolean) => void) => {
              cb(false);
              return () => undefined;
            }),
          },
        },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.removeItem(favKey);
  });

  function buttonContaining(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.trim().includes(text),
    ) as HTMLButtonElement | undefined;
  }

  it('defaults player names to Anh and Em and toggles VN/EN copy', async () => {
    const fixture = TestBed.createComponent(DrawGuess);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    buttonContaining(element, '1 thiết bị')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect((element.querySelector('#player-1') as HTMLInputElement).value).toBe('Anh');
    expect((element.querySelector('#player-2') as HTMLInputElement).value).toBe('Em');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Ca Dao Tục Ngữ Việt Nam');

    (element.querySelector('.lang-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(
      'Vietnamese Proverbs · Draw & Guess',
    );
    expect(buttonContaining(element, 'Start Game')).toBeTruthy();
  });

  it('runs a full Pass & Play match with reroll limit, peek, timer, scoring, punishment, and gallery', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(DrawGuess);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    buttonContaining(element, '1 thiết bị')!.click();
    fixture.detectChanges();

    // Select 4 turns & 30s timer
    buttonContaining(element, '4 lượt')!.click();
    buttonContaining(element, '30s')!.click();
    buttonContaining(element, 'Bắt đầu chơi')!.click();
    fixture.detectChanges();

    // Turn 1 Handoff (Anh draws, Em looks away)
    expect(element.textContent).toContain('Lượt vẽ của Anh');
    expect(element.textContent).toContain('Em ơi, quay đi chỗ khác');
    buttonContaining(element, 'Xem câu đố bí mật')!.click();
    fixture.detectChanges();

    const firstSecret = element.querySelector('.secret-word')?.textContent?.trim();
    expect(firstSecret).toBeTruthy();
    expect(element.querySelector('.meaning-hint')?.textContent?.trim()).toBeTruthy();

    // Reroll limit: 1 per turn
    const rerollBtn = buttonContaining(element, 'Đổi câu khác')!;
    rerollBtn.click();
    fixture.detectChanges();
    expect(buttonContaining(element, 'Đã hết lượt đổi')?.disabled).toBe(true);

    // Start drawing -> timer starts + peek/hide toggle works
    buttonContaining(element, 'Bắt đầu vẽ')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.clock')?.textContent).toContain('30s');
    expect(element.querySelector('.peek-word')).toBeNull();

    buttonContaining(element, 'Xem lại câu đố')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.peek-word')).toBeTruthy();

    // Let timer expire automatically -> enters guessing phase
    vi.advanceTimersByTime(30_000);
    fixture.detectChanges();
    expect(element.textContent).toContain('Đưa máy cho Em');

    // Reveal answer -> Guessed Right (+1 for Em)
    buttonContaining(element, 'Hiện đáp án')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.meaning-hint')?.textContent?.trim()).toBeTruthy();
    buttonContaining(element, 'Đoán đúng rồi!')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.celebration-box')?.textContent).toContain('+1 điểm cho Em');

    // Turn 2: swap roles (Em draws, Anh guesses) -> Missed It shows punishment
    buttonContaining(element, 'Lượt tiếp theo')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Lượt vẽ của Em');

    buttonContaining(element, 'Xem câu đố bí mật')!.click();
    fixture.detectChanges();
    buttonContaining(element, 'Bắt đầu vẽ')!.click();
    fixture.detectChanges();
    buttonContaining(element, 'Xong')!.click();
    fixture.detectChanges();
    buttonContaining(element, 'Hiện đáp án')!.click();
    fixture.detectChanges();
    buttonContaining(element, 'Chưa đoán ra')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.punishment-card')).toBeTruthy();

    // Finish remaining 2 turns (Turn 3 & Turn 4)
    for (let t = 3; t <= 4; t++) {
      buttonContaining(element, 'Lượt tiếp theo')!.click();
      fixture.detectChanges();
      buttonContaining(element, 'Xem câu đố bí mật')!.click();
      fixture.detectChanges();
      buttonContaining(element, 'Bắt đầu vẽ')!.click();
      fixture.detectChanges();
      buttonContaining(element, 'Xong')!.click();
      fixture.detectChanges();
      buttonContaining(element, 'Hiện đáp án')!.click();
      fixture.detectChanges();
      buttonContaining(element, 'Đoán đúng rồi!')!.click();
      fixture.detectChanges();
    }

    // Enter Memory Gallery
    buttonContaining(element, 'Xem tổng kết & Kỷ niệm')!.click();
    fixture.detectChanges();

    expect(element.querySelectorAll('.gallery-card')).toHaveLength(4);
    expect(element.textContent).toContain('Em thắng rồi!');

    // Favorite a drawing and verify localStorage persistence
    buttonContaining(element, 'Yêu thích')!.click();
    fixture.detectChanges();
    expect(localStorage.getItem(favKey)).toBeTruthy();
    expect(buttonContaining(element, 'Đã yêu thích')).toBeTruthy();
  });
});

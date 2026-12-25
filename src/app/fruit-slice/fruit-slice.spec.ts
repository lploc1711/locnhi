import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { FruitSlice } from './fruit-slice';

describe('FruitSlice component', () => {
  const bestKey = 'locnhi:fruit-slice:best:v1';

  beforeEach(() => {
    localStorage.removeItem(bestKey);
    TestBed.configureTestingModule({
      imports: [FruitSlice],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'fs-user', displayName: 'Test' }),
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
    localStorage.removeItem(bestKey);
  });

  function modeBtn(root: HTMLElement, label: string): HTMLButtonElement {
    return Array.from(root.querySelectorAll('button')).find(b =>
      b.textContent?.includes(label),
    ) as HTMLButtonElement;
  }

  it('renders the wooden dojo start menu with Classic, Zen, and Arcade modes', () => {
    const fixture = TestBed.createComponent(FruitSlice);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Fruit Slice Dojo');
    expect(el.querySelector('canvas.game-canvas')).not.toBeNull();
    expect(modeBtn(el, 'Classic')).toBeDefined();
    expect(modeBtn(el, 'Zen')).toBeDefined();
    expect(modeBtn(el, 'Arcade')).toBeDefined();
  });

  it('starts each mode with the right HUD indicators and supports Pause/Resume', () => {
    const fixture = TestBed.createComponent(FruitSlice);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Classic -> 3 lives
    modeBtn(el, 'Classic').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.life-x')).toHaveLength(3);

    // Pause via Escape key and resume via P key
    comp.onKeyDown(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(comp.screen()).toBe('paused');
    expect(el.textContent).toContain('Tạm dừng');

    comp.onKeyDown(new KeyboardEvent('keydown', { key: 'p' }));
    fixture.detectChanges();
    expect(comp.screen()).toBe('playing');

    // Zen -> 1:30 timer
    comp.startGame('zen');
    fixture.detectChanges();
    expect(el.querySelector('.timer')?.textContent?.trim()).toBe('1:30');

    // Arcade -> 1:00 timer
    comp.startGame('arcade');
    fixture.detectChanges();
    expect(el.querySelector('.timer')?.textContent?.trim()).toBe('1:00');
  });

  it('toggles mute and persists personal best on Game Over', () => {
    const fixture = TestBed.createComponent(FruitSlice);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    comp.startGame('arcade');
    fixture.detectChanges();

    expect(comp.sound.muted()).toBe(false);
    const muteBtn = el.querySelector<HTMLButtonElement>('.icon-btn')!;
    muteBtn.click();
    fixture.detectChanges();
    expect(comp.sound.muted()).toBe(true);

    comp.triggerGameOverForTest(42, 4);
    fixture.detectChanges();

    expect(el.textContent).toContain('Kết thúc!');
    expect(el.textContent).toContain('Kỷ lục mới!');
    expect(el.textContent).toContain('42');
    expect(el.textContent).toContain('4');
    expect(JSON.parse(localStorage.getItem(bestKey) ?? '{}').arcade).toBe(42);

    modeBtn(el, 'Chơi lại').click();
    fixture.detectChanges();
    expect(comp.screen()).toBe('playing');
    expect(comp.score()).toBe(0);
  });
});

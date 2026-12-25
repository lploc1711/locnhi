import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { Caro } from './caro';

describe('Caro component', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Caro],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'caro-user', displayName: 'Test' }),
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
    vi.useRealTimers();
  });

  it('renders header, controls, scoreboard, and infinite canvas board', () => {
    const fixture = TestBed.createComponent(Caro);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Caro Infinite Zone');
    expect(el.querySelector('canvas.caro-canvas')).not.toBeNull();
    expect(el.textContent).toContain('Bạn (X)');
    expect(el.textContent).toContain('Máy · Thường');
    expect(el.textContent).toContain('Chặn 2 đầu');
  });

  it('toggles mode, hides difficulty in 2-player mode, and switches rule mode', () => {
    const fixture = TestBed.createComponent(Caro);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const btn = (label: string) =>
      Array.from(el.querySelectorAll('button')).find(b =>
        b.textContent?.includes(label),
      ) as HTMLButtonElement;

    expect(btn('Khó')).toBeDefined();

    btn('2 Người').click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Người chơi 1 (X)');
    expect(el.textContent).toContain('Người chơi 2 (O)');
    expect(btn('Khó')).toBeUndefined();

    btn('Tự do').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.ruleMode()).toBe('freestyle');
  });

  it('plays PvP moves, detects win, updates score, and supports undo', () => {
    const fixture = TestBed.createComponent(Caro);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.setMode('pvp');
    fixture.detectChanges();

    // Play a quick X horizontal win on negative coords
    const moves: Array<[number, number]> = [
      [-5, 0], // X
      [-5, 1], // O
      [-4, 0], // X
      [-4, 1], // O
      [-3, 0], // X
      [-3, 1], // O
      [-2, 0], // X
      [-2, 1], // O
      [-1, 0], // X wins!
    ];
    for (const [x, y] of moves) {
      comp.onPlaceMove({ x, y });
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(comp.state().winner).toBe('X');
    expect(comp.seriesScore().X).toBe(1);
    expect(el.querySelector('.gameover-card')).not.toBeNull();
    expect(el.textContent).toContain('Người chơi 1 (X) chiến thắng!');

    comp.undo();
    fixture.detectChanges();
    expect(comp.state().winner).toBeNull();
    expect(comp.seriesScore().X).toBe(0);
    expect(el.querySelector('.gameover-card')).toBeNull();
  });

  it('auto-replies in AI mode after player places a stone', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(Caro);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.onPlaceMove({ x: 0, y: 0 });
    fixture.detectChanges();
    expect(comp.isAiThinking()).toBe(true);
    expect(comp.state().moves).toHaveLength(1);

    vi.advanceTimersByTime(400);
    fixture.detectChanges();

    expect(comp.isAiThinking()).toBe(false);
    expect(comp.state().moves).toHaveLength(2);
    expect(comp.state().lastMove?.mark).toBe('O');
  });

  it('opens and closes the rules modal', () => {
    const fixture = TestBed.createComponent(Caro);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const rulesBtn = Array.from(el.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Luật chơi'),
    ) as HTMLButtonElement;
    rulesBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.rules-modal')).not.toBeNull();

    const closeBtn = el.querySelector<HTMLButtonElement>('.close-btn')!;
    closeBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.rules-modal')).toBeNull();
  });
});

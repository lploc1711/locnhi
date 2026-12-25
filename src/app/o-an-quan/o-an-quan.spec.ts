import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { OAnQuan } from './o-an-quan';

describe('OAnQuan component', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OAnQuan],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'oaq-user', displayName: 'Test' }),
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

  it('renders 10 small pits and 2 Mandarin pits with initial stone counts', () => {
    const fixture = TestBed.createComponent(OAnQuan);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('.pit.small')).toHaveLength(10);
    expect(el.querySelectorAll('.pit.quan')).toHaveLength(2);
    expect(el.textContent).toContain('Ô Ăn Quan');
    expect(el.textContent).toContain('Người chơi 1');
  });

  it('shows direction picker when a valid pit is clicked and executes a move', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(OAnQuan);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.dir-picker')).toBeNull();
    const bottomPits = el.querySelectorAll<HTMLButtonElement>('.bottom-row .pit.small');
    bottomPits[0].click();
    fixture.detectChanges();

    const dirButtons = el.querySelectorAll<HTMLButtonElement>('.dir-picker .dir-btn');
    expect(dirButtons).toHaveLength(2);

    // Switch to 2-player mode first so AI doesn't chain-schedule in this check
    const pvpBtn = Array.from(el.querySelectorAll('button')).find(b =>
      b.textContent?.includes('2 Người'),
    ) as HTMLButtonElement;
    pvpBtn.click();
    fixture.detectChanges();

    el.querySelectorAll<HTMLButtonElement>('.bottom-row .pit.small')[0].click();
    fixture.detectChanges();
    el.querySelectorAll<HTMLButtonElement>('.dir-picker .dir-btn')[1].click();
    fixture.detectChanges();

    vi.advanceTimersByTime(6000);
    fixture.detectChanges();

    expect(el.textContent).toContain('Người chơi 2');
  });

  it('opens and closes the How to Play rules modal', () => {
    const fixture = TestBed.createComponent(OAnQuan);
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

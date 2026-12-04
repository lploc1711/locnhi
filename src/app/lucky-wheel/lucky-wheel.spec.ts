import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { LuckyWheel } from './lucky-wheel';
import { WHEEL_PRESETS } from './wheel';

describe('LuckyWheel component', () => {
  const storageKey = 'locnhi:lucky-wheel:wheel-user';

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({
      imports: [LuckyWheel],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'wheel-user', displayName: 'Test' }),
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
    localStorage.removeItem(storageKey);
  });

  function buttonByText(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    ) as HTMLButtonElement | undefined;
  }

  it('renders the default preset slices and switches presets', () => {
    const fixture = TestBed.createComponent(LuckyWheel);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('svg.wheel path')).toHaveLength(WHEEL_PRESETS[0].items.length);
    expect(element.querySelectorAll('.option-list li')).toHaveLength(WHEEL_PRESETS[0].items.length);

    buttonByText(element, WHEEL_PRESETS[3].label)!.click();
    fixture.detectChanges();

    expect(element.querySelectorAll('svg.wheel path')).toHaveLength(WHEEL_PRESETS[3].items.length);
    expect(element.textContent).toContain(WHEEL_PRESETS[3].items[0]);
  });

  it('adds and removes options, persists to localStorage, and enforces minimum 2 options', async () => {
    const fixture = TestBed.createComponent(LuckyWheel);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const input = element.querySelector('#new-option') as HTMLInputElement;
    input.value = 'Bánh tráng trộn';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (element.querySelector('.add-form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelectorAll('.option-list li')).toHaveLength(
      WHEEL_PRESETS[0].items.length + 1,
    );
    expect(localStorage.getItem(storageKey)).toContain('Bánh tráng trộn');

    while (element.querySelectorAll('.option-list li').length > 2) {
      (element.querySelector('.option-list .remove') as HTMLButtonElement).click();
      fixture.detectChanges();
    }

    const remainingRemoves = Array.from(
      element.querySelectorAll('.option-list .remove'),
    ) as HTMLButtonElement[];
    expect(remainingRemoves).toHaveLength(2);
    expect(remainingRemoves.every((button) => button.disabled)).toBe(true);
  });

  it('spins the wheel, announces a winner, records history, and removes winner when enabled', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(LuckyWheel);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    const toggle = element.querySelector('.toggle input[type="checkbox"]') as HTMLInputElement;
    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const initialCount = WHEEL_PRESETS[0].items.length;
    buttonByText(element, 'Quay ngay')!.click();
    fixture.detectChanges();

    expect(buttonByText(element, 'Đang quay…')?.disabled).toBe(true);

    vi.advanceTimersByTime(4300);
    fixture.detectChanges();

    const winnerText = element.querySelector('.winner strong')?.textContent?.trim();
    expect(winnerText).toBeTruthy();
    expect(WHEEL_PRESETS[0].items).toContain(winnerText);
    expect(element.querySelector('.history')?.textContent).toContain(winnerText);
    expect(element.querySelectorAll('.option-list li')).toHaveLength(initialCount - 1);
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { SIZE } from './blocks';
import { HeartBlocks } from './heart-blocks';
import { RoomService } from './room.service';

describe('HeartBlocks solo mode', () => {
  const bestKey = 'locnhi:block-blast:best:solo-user';
  let setOnline: (online: boolean) => void;
  let roomServiceMock: {
    connection: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    join: ReturnType<typeof vi.fn>;
    watch: ReturnType<typeof vi.fn>;
    append: ReturnType<typeof vi.fn>;
    requestRematch: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.removeItem(bestKey);
    roomServiceMock = {
      connection: vi.fn((next: (online: boolean) => void) => {
        setOnline = next;
        next(false);
        return () => undefined;
      }),
      create: vi.fn(),
      join: vi.fn(),
      watch: vi.fn(),
      append: vi.fn(),
      requestRematch: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [HeartBlocks],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'solo-user', displayName: 'Test' }),
            loading: signal(false),
            busy: signal(false),
            error: signal(null),
            signOut: vi.fn(),
          },
        },
        { provide: RoomService, useValue: roomServiceMock },
      ],
    });
  });

  afterEach(() => {
    localStorage.removeItem(bestKey);
  });

  function buttonByText(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    ) as HTMLButtonElement | undefined;
  }

  it('enables single-player in the lobby even while offline', () => {
    const fixture = TestBed.createComponent(HeartBlocks);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    const soloButton = buttonByText(element, 'Chơi một mình');
    const createRoomButton = buttonByText(element, 'Tạo phòng 2 người');
    expect(soloButton?.disabled).toBe(false);
    expect(createRoomButton?.disabled).toBe(true);

    setOnline(true);
    fixture.detectChanges();
    expect(createRoomButton?.disabled).toBe(false);
  });

  it('starts a solo board without creating a room or requiring another player', () => {
    const fixture = TestBed.createComponent(HeartBlocks);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    buttonByText(element, 'Chơi một mình')!.click();
    fixture.detectChanges();

    expect(roomServiceMock.create).not.toHaveBeenCalled();
    expect(element.querySelectorAll('.board .cell')).toHaveLength(SIZE * SIZE);
    expect(element.querySelectorAll('.tray .piece')).toHaveLength(3);
    expect(element.querySelector('.own-score')?.textContent).toContain('Điểm0');
    expect(element.querySelector('.other-score')?.textContent).toContain('Kỷ lục0');
    expect(element.textContent).not.toContain('Đang kết nối lại');
    expect(element.textContent).not.toContain('Dữ liệu ván chơi không hợp lệ');
  });

  it('places a piece, updates score and personal best, and restarts or exits cleanly', () => {
    const fixture = TestBed.createComponent(HeartBlocks);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    buttonByText(element, 'Chơi một mình')!.click();
    fixture.detectChanges();

    const firstPiece = element.querySelector('.tray .piece') as HTMLButtonElement;
    firstPiece.click();
    fixture.detectChanges();

    const cells = Array.from(element.querySelectorAll('.board .cell')) as HTMLButtonElement[];
    for (const cell of cells) {
      cell.click();
      fixture.detectChanges();
      if (element.querySelectorAll('.tray .piece').length === 2) break;
    }

    const scoreText = element.querySelector('.own-score strong')?.textContent?.trim() ?? '0';
    const score = Number(scoreText);
    expect(score).toBeGreaterThan(0);
    expect(element.querySelector('.other-score strong')?.textContent?.trim()).toBe(scoreText);
    expect(localStorage.getItem(bestKey)).toBe(scoreText);

    buttonByText(element, 'Chơi lại')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Chơi lại từ đầu?');

    const confirmButtons = Array.from(
      element.querySelectorAll('[role="alertdialog"] button'),
    ) as HTMLButtonElement[];
    confirmButtons.find((button) => button.textContent?.trim() === 'Chơi lại')!.click();
    fixture.detectChanges();

    expect(element.querySelector('.own-score strong')?.textContent?.trim()).toBe('0');
    expect(element.querySelector('.other-score strong')?.textContent?.trim()).toBe(scoreText);

    (element.querySelector('[aria-label="Về sảnh"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(buttonByText(element, 'Chơi một mình')).toBeTruthy();
    expect(element.querySelector('.board')).toBeNull();
  });
});

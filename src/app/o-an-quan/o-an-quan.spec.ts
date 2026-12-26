import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { PartyConnection, type PartyRoom } from '../couple-party/party-connection';
import { createInitialState } from './o-an-quan-engine';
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

describe('OAnQuan online mode', () => {
  let mockConnection: {
    room: ReturnType<typeof signal<PartyRoom | null>>;
    status: ReturnType<typeof signal<'connecting' | 'online' | 'offline'>>;
    error: ReturnType<typeof signal<string>>;
    connect: ReturnType<typeof vi.fn>;
    open: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    join: ReturnType<typeof vi.fn>;
    leave: ReturnType<typeof vi.fn>;
    command: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockConnection = {
      room: signal<PartyRoom | null>(null),
      status: signal<'connecting' | 'online' | 'offline'>('online'),
      error: signal(''),
      connect: vi.fn(),
      open: vi.fn().mockResolvedValue(undefined),
      create: vi.fn(),
      join: vi.fn(),
      leave: vi.fn(),
      command: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [OAnQuan],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'oaq-guest', displayName: 'Nhi' }),
            loading: signal(false),
            busy: signal(false),
            error: signal(null),
            signOut: vi.fn(),
          },
        },
      ],
    }).overrideComponent(OAnQuan, {
      set: { providers: [{ provide: PartyConnection, useValue: mockConnection }] },
    });
  });

  it('flips board for Guest (seat 1) and maps visual direction right -> engine direction left', () => {
    const fixture = TestBed.createComponent(OAnQuan);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const btn = (label: string) =>
      Array.from(el.querySelectorAll('button')).find(b =>
        b.textContent?.includes(label),
      ) as HTMLButtonElement;

    btn('Online 2P').click();
    fixture.detectChanges();
    expect(mockConnection.connect).toHaveBeenCalled();

    btn('Tạo phòng mới').click();
    expect(mockConnection.create).toHaveBeenCalledWith('o-an-quan');

    const game = createInitialState();
    game.currentPlayer = 2;
    mockConnection.room.set({
      type: 'room',
      room: 'abcdef1234567890abcdef1234567890',
      game: 'o-an-quan',
      phase: 'PLAYING',
      round: 1,
      revision: 4,
      seat: 1,
      players: [
        { name: 'Loc', ready: false, connected: true },
        { name: 'Nhi', ready: false, connected: true },
      ],
      state: {
        stage: 'playing',
        seat: 1,
        game,
        moveSeq: 0,
        lastMove: null,
        winner: null,
        reason: null,
      },
      result: null,
      settings: {},
      tickAt: null,
      serverNow: Date.now(),
    });
    fixture.detectChanges();
    fixture.detectChanges();

    expect(fixture.componentInstance.bottomRowOrder()).toEqual([6, 7, 8, 9, 10]);
    expect(el.textContent).toContain('Nhi (bạn)');

    const bottomPits = el.querySelectorAll<HTMLButtonElement>('.bottom-row .pit.small');
    bottomPits[1].click(); // pit index 7
    fixture.detectChanges();
    el.querySelectorAll<HTMLButtonElement>('.dir-picker .dir-btn')[1].click(); // visual right
    expect(mockConnection.command).toHaveBeenCalledWith('play', {
      op: 'sow',
      pit: 7,
      direction: 'left',
      seq: 0,
    });
  });
});

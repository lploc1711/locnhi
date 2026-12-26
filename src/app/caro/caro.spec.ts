import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { PartyConnection, type PartyRoom } from '../couple-party/party-connection';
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

describe('Caro online mode', () => {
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
      imports: [Caro],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ uid: 'caro-host', displayName: 'Loc' }),
            loading: signal(false),
            busy: signal(false),
            error: signal(null),
            signOut: vi.fn(),
          },
        },
      ],
    }).overrideComponent(Caro, {
      set: { providers: [{ provide: PartyConnection, useValue: mockConnection }] },
    });
  });

  it('switches to Online 2P, creates a room, configures rules, and handles undo/draw banners', () => {
    const fixture = TestBed.createComponent(Caro);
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
    expect(mockConnection.create).toHaveBeenCalledWith('caro');

    mockConnection.room.set({
      type: 'room',
      room: '1234567890abcdef1234567890abcdef',
      game: 'caro',
      phase: 'WAITING',
      round: 1,
      revision: 1,
      seat: 0,
      players: [{ name: 'Loc', ready: false, connected: true }],
      state: null,
      result: null,
      settings: { blockTwoEnds: true },
      tickAt: null,
      serverNow: Date.now(),
    });
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#orp-invite-url')?.value).toContain(
      '/games/caro?room=1234567890abcdef1234567890abcdef',
    );
    const cb = el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    cb.checked = false;
    cb.dispatchEvent(new Event('change'));
    expect(mockConnection.command).toHaveBeenCalledWith('configure', { blockTwoEnds: false });

    mockConnection.room.set({
      type: 'room',
      room: '1234567890abcdef1234567890abcdef',
      game: 'caro',
      phase: 'PLAYING',
      round: 1,
      revision: 5,
      seat: 0,
      players: [
        { name: 'Loc', ready: false, connected: true },
        { name: 'Nhi', ready: false, connected: true },
      ],
      state: {
        stage: 'playing',
        blockTwoEnds: true,
        firstSeat: 0,
        turn: 0,
        seat: 0,
        moves: [{ x: 0, y: 0, seat: 0 }, { x: 1, y: 0, seat: 1 }],
        lastMove: { x: 1, y: 0, seat: 1 },
        winner: null,
        winLine: [],
        reason: null,
        drawOffer: 1,
        undoRequest: 1,
      },
      result: null,
      settings: { blockTwoEnds: true },
      tickAt: null,
      serverNow: Date.now(),
    });
    fixture.detectChanges();
    fixture.detectChanges();

    expect(el.textContent).toContain('Người ấy xin đi lại nước vừa rồi.');
    expect(el.textContent).toContain('Người ấy đề nghị hòa ván này.');
    btn('Đồng ý').click();
    expect(mockConnection.command).toHaveBeenCalledWith('play', { op: 'undo-accept' });
  });
});

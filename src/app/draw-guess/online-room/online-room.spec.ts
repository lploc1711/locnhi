import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../auth/auth.service';
import type {
  Lang,
  OnlineGalleryEntry,
  OnlineRoomPublic,
  OnlineRoomSecret,
  RoomSettings,
} from '../draw-guess-data';
import { DrawGuessRoomService } from '../draw-guess-room.service';
import { OnlineRoom } from './online-room';

@Component({
  imports: [OnlineRoom],
  template: `<app-online-room [lang]="lang()" />`,
})
class OnlineRoomHost {
  readonly lang = signal<Lang>('vi');
}

describe('OnlineRoom 2-device Draw & Guess', () => {
  const roomCode = '0123456789abcdef01234567';
  const authUser = signal<{ uid: string; displayName: string } | null>({
    uid: 'host-uid',
    displayName: 'Anh',
  });
  let queryParams$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let publicState: OnlineRoomPublic | null;
  let secretState: OnlineRoomSecret | null;
  const publicListeners = new Set<(room: OnlineRoomPublic | null) => void>();
  const secretListeners = new Set<(secret: OnlineRoomSecret | null) => void>();

  const emitPublic = () => {
    const snap = publicState ? structuredClone(publicState) : null;
    for (const fn of publicListeners) fn(snap);
  };
  const emitSecret = () => {
    const snap = secretState ? structuredClone(secretState) : null;
    for (const fn of secretListeners) fn(snap);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let roomServiceStub: { [K in keyof DrawGuessRoomService]: ReturnType<typeof vi.fn<(...args: any[]) => any>> };

  beforeEach(() => {
    localStorage.removeItem('locnhi:draw-guess:favorites:host-uid');
    localStorage.removeItem('locnhi:draw-guess:favorites:guest-uid');
    authUser.set({ uid: 'host-uid', displayName: 'Anh' });
    queryParams$ = new BehaviorSubject(convertToParamMap({}));
    publicState = null;
    secretState = null;
    publicListeners.clear();
    secretListeners.clear();

    roomServiceStub = {
      connection: vi.fn((cb: (online: boolean) => void) => {
        cb(true);
        return () => undefined;
      }),
      createRoom: vi.fn(async (uid: string, name: string, settings: RoomSettings) => {
        publicState = {
          host: { uid, name },
          settings,
          status: 'waiting',
          turn: 1,
          drawerSeat: 0,
          stage: 'drawing',
          scores: { 0: 0, 1: 0 },
          rerollsUsed: 0,
        };
        return roomCode;
      }),
      joinRoom: vi.fn(async (_code: string, uid: string, name: string) => {
        if (publicState && publicState.host.uid !== uid && !publicState.guest) {
          publicState = { ...publicState, guest: { uid, name } };
          emitPublic();
        }
      }),
      watchPublic: vi.fn((_code: string, next: (room: OnlineRoomPublic | null) => void) => {
        publicListeners.add(next);
        next(publicState ? structuredClone(publicState) : null);
        return () => publicListeners.delete(next);
      }),
      watchSecret: vi.fn((_code: string, next: (secret: OnlineRoomSecret | null) => void) => {
        secretListeners.add(next);
        next(secretState ? structuredClone(secretState) : null);
        return () => secretListeners.delete(next);
      }),
      startMatch: vi.fn(async (_code: string, settings: RoomSettings) => {
        publicState = {
          ...publicState!,
          settings,
          status: 'playing',
          turn: 1,
          drawerSeat: 0,
          stage: 'drawing',
          scores: { 0: 0, 1: 0 },
          rerollsUsed: 0,
          usedTopics: {},
          gallery: {},
        };
        secretState = null;
        emitPublic();
      }),
      setSecretTopic: vi.fn(async (_code: string, turn: number, topicId: string, reroll: boolean) => {
        secretState = { turn, topicId };
        publicState = {
          ...publicState!,
          usedTopics: { ...(publicState?.usedTopics ?? {}), [topicId]: true },
          rerollsUsed: reroll ? 1 : publicState!.rerollsUsed,
        };
        emitSecret();
        emitPublic();
      }),
      sendDrawing: vi.fn(async (_code: string, drawingUrl: string) => {
        publicState = { ...publicState!, drawingUrl, stage: 'guessing' };
        emitPublic();
      }),
      lockInGuess: vi.fn(async (_code: string, guessText: string) => {
        publicState = { ...publicState!, guessText };
        emitPublic();
      }),
      revealAnswer: vi.fn(async (_code: string, topicId: string) => {
        publicState = { ...publicState!, revealedTopicId: topicId, stage: 'revealed' };
        emitPublic();
      }),
      confirmOutcome: vi.fn(
        async (_code: string, entry: OnlineGalleryEntry, nextScores: { 0: number; 1: number }) => {
          publicState = {
            ...publicState!,
            outcome: entry.guessed ? 'guessed' : 'missed',
            punishmentId: entry.punishmentId,
            scores: nextScores,
            stage: 'scored',
            gallery: { ...(publicState?.gallery ?? {}), [String(entry.turn)]: entry },
          };
          emitPublic();
        },
      ),
      nextTurn: vi.fn(
        async (_code: string, finished: boolean, nextTurn: number, nextDrawerSeat: 0 | 1) => {
          if (finished) {
            publicState = { ...publicState!, status: 'finished' };
          } else {
            publicState = {
              ...publicState!,
              turn: nextTurn,
              drawerSeat: nextDrawerSeat,
              stage: 'drawing',
              rerollsUsed: 0,
              drawingUrl: undefined,
              guessText: undefined,
              revealedTopicId: undefined,
              outcome: undefined,
              punishmentId: undefined,
            };
          }
          emitPublic();
        },
      ),
    };

    TestBed.configureTestingModule({
      imports: [OnlineRoomHost],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: authUser } },
        { provide: DrawGuessRoomService, useValue: roomServiceStub },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: queryParams$.asObservable() },
        },
      ],
    });

    vi.spyOn(TestBed.inject(Router), 'navigate').mockImplementation(async (_commands, extras) => {
      const nextRoom = extras?.queryParams?.['room'];
      queryParams$.next(convertToParamMap(nextRoom ? { room: String(nextRoom) } : {}));
      return true;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.removeItem('locnhi:draw-guess:favorites:host-uid');
    localStorage.removeItem('locnhi:draw-guess:favorites:guest-uid');
  });

  function buttonContaining(root: HTMLElement, text: string): HTMLButtonElement | undefined {
    return Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.trim().includes(text),
    ) as HTMLButtonElement | undefined;
  }

  it('syncs a full 2-device room lifecycle: create, join, draw, guess, reveal, punish, swap, and gallery', async () => {
    const hostFixture = TestBed.createComponent(OnlineRoomHost);
    hostFixture.detectChanges();
    const hostEl = hostFixture.nativeElement as HTMLElement;

    // Host configures 4 turns & creates room
    buttonContaining(hostEl, '4 lượt')!.click();
    buttonContaining(hostEl, 'Tạo phòng & Lấy mã mời')!.click();
    await vi.waitFor(() => {
      hostFixture.detectChanges();
      expect(hostEl.textContent).toContain('Phòng chờ 2 người');
    });
    expect((hostEl.querySelector('input[type="url"]') as HTMLInputElement).value).toContain(
      `room=${roomCode}`,
    );

    // Partner joins the room
    await roomServiceStub.joinRoom(roomCode, 'guest-uid', 'Em');
    hostFixture.detectChanges();
    expect(hostEl.querySelector('.muted')?.textContent).toMatch(/Anh\s+♥\s+Em/);

    // Host starts match -> Turn 1 Drawing (Host is Drawer)
    buttonContaining(hostEl, 'Bắt đầu chơi')!.click();
    await vi.waitFor(() => expect(publicState?.status).toBe('playing'));
    hostFixture.detectChanges();

    expect(hostEl.querySelector('.secret-word')?.textContent?.trim()).toBeTruthy();

    // Reroll once, then disabled
    buttonContaining(hostEl, 'Đổi câu')!.click();
    await vi.waitFor(() => expect(publicState?.rerollsUsed).toBe(1));
    hostFixture.detectChanges();
    expect(buttonContaining(hostEl, 'Đã đổi (1/1)')?.disabled).toBe(true);

    // Drawer sends drawing -> moves to Guessing stage
    buttonContaining(hostEl, 'Gửi tranh')!.click();
    await vi.waitFor(() => expect(publicState?.stage).toBe('guessing'));
    hostFixture.detectChanges();
    expect(hostEl.textContent).toContain('Đang đợi Em nhập đáp án');

    // Guesser locks in guess -> Drawer unlocks Reveal Answer
    await roomServiceStub.lockInGuess(roomCode, 'Uống nước nhớ nguồn');
    hostFixture.detectChanges();
    const revealBtn = buttonContaining(hostEl, 'Mở đáp án');
    expect(revealBtn).toBeTruthy();

    // Drawer taps Reveal Answer -> comparison shown, Guessed Right (+1)
    revealBtn!.click();
    await vi.waitFor(() => expect(publicState?.stage).toBe('revealed'));
    hostFixture.detectChanges();
    expect(hostEl.textContent).toContain('Uống nước nhớ nguồn');

    buttonContaining(hostEl, 'Đoán đúng rồi!')!.click();
    await vi.waitFor(() => expect(publicState?.stage).toBe('scored'));
    hostFixture.detectChanges();
    expect(hostEl.querySelector('.celebration-box')?.textContent).toContain('+1 điểm cho Em');

    // Next Turn -> Turn 2 swaps roles (Em is now Drawer, Anh is Guesser)
    buttonContaining(hostEl, 'Lượt tiếp theo')!.click();
    await vi.waitFor(() => expect(publicState?.turn).toBe(2));
    hostFixture.detectChanges();

    expect(publicState?.drawerSeat).toBe(1);
    expect(hostEl.textContent).toContain('Em đang vẽ kiệt tác');

    // Verify EN toggle updates waiting text
    hostFixture.componentInstance.lang.set('en');
    hostFixture.detectChanges();
    expect(hostEl.textContent).toContain('Em is working on a masterpiece');
    hostFixture.componentInstance.lang.set('vi');
    hostFixture.detectChanges();

    // Complete Turn 2 through state updates to reach Memory Gallery
    await roomServiceStub.setSecretTopic(roomCode, 2, 'cd-fun-ech-ngoi-day-gieng', false);
    await roomServiceStub.sendDrawing(roomCode, 'data:image/png;base64,test2');
    await roomServiceStub.lockInGuess(roomCode, 'Ếch ngồi đáy giếng');
    await roomServiceStub.revealAnswer(roomCode, 'cd-fun-ech-ngoi-day-gieng');
    await roomServiceStub.confirmOutcome(
      roomCode,
      {
        turn: 2,
        drawerSeat: 1,
        drawerName: 'Em',
        guesserName: 'Anh',
        topicId: 'cd-fun-ech-ngoi-day-gieng',
        guessText: 'Ếch ngồi đáy giếng',
        imageDataUrl: 'data:image/png;base64,test2',
        guessed: false,
        punishmentId: 'pun-massage',
      },
      { 0: 0, 1: 1 },
    );
    hostFixture.detectChanges();
    expect(hostEl.querySelector('.punishment-card')?.textContent).toContain('Massage vai');

    await roomServiceStub.nextTurn(roomCode, true, 5, 0);
    hostFixture.detectChanges();

    expect(hostEl.textContent).toContain('Em thắng rồi!');
    expect(hostEl.textContent).toContain('Bộ sưu tập kỷ niệm');
    expect(hostEl.querySelectorAll('.gallery-card')).toHaveLength(2);
    expect(hostEl.textContent).toContain('Uống nước nhớ nguồn');
    expect(hostEl.textContent).toContain('Ếch ngồi đáy giếng');

    buttonContaining(hostEl, 'Yêu thích')!.click();
    hostFixture.detectChanges();
    expect(localStorage.getItem('locnhi:draw-guess:favorites:host-uid')).toBeTruthy();
  });
});

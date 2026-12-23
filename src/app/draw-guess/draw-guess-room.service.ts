import { Injectable, inject } from '@angular/core';
import {
  get,
  getDatabase,
  onValue,
  ref,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { FirebaseService } from '../firebase/firebase.service';
import type {
  OnlineGalleryEntry,
  OnlineRoomPublic,
  OnlineRoomSecret,
  RoomSettings,
} from './draw-guess-data';

@Injectable({ providedIn: 'root' })
export class DrawGuessRoomService {
  private readonly db = getDatabase(inject(FirebaseService).app);

  private publicPath(code: string): string {
    return `drawGuess/${code}/public`;
  }

  private secretPath(code: string): string {
    return `drawGuess/${code}/secret`;
  }

  connection(next: (online: boolean) => void): () => void {
    return onValue(ref(this.db, '.info/connected'), (snap) => next(snap.val() === true));
  }

  async createRoom(hostUid: string, hostName: string, settings: RoomSettings): Promise<string> {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('');
    await set(ref(this.db, this.publicPath(code)), {
      host: { uid: hostUid, name: hostName },
      createdAt: serverTimestamp(),
      settings,
      status: 'waiting',
      turn: 1,
      drawerSeat: 0,
      stage: 'drawing',
      scores: { 0: 0, 1: 0 },
      rerollsUsed: 0,
    });
    return code;
  }

  async joinRoom(code: string, guestUid: string, guestName: string): Promise<void> {
    const pubRef = ref(this.db, this.publicPath(code));
    try {
      if ((await get(pubRef)).exists()) return;
    } catch {
      // Unseated players cannot read public room data before claiming the guest seat.
    }
    await set(ref(this.db, `${this.publicPath(code)}/guest`), { uid: guestUid, name: guestName });
  }

  watchPublic(
    code: string,
    next: (room: OnlineRoomPublic | null) => void,
    onError: (error: Error) => void,
  ): () => void {
    return onValue(
      ref(this.db, this.publicPath(code)),
      (snapshot) => next(snapshot.val() as OnlineRoomPublic | null),
      onError,
    );
  }

  watchSecret(
    code: string,
    next: (secret: OnlineRoomSecret | null) => void,
    onError?: (error: Error) => void,
  ): () => void {
    return onValue(
      ref(this.db, this.secretPath(code)),
      (snapshot) => next(snapshot.val() as OnlineRoomSecret | null),
      onError,
    );
  }

  async startMatch(code: string, settings: RoomSettings): Promise<void> {
    await update(ref(this.db, this.publicPath(code)), {
      settings,
      status: 'playing',
      turn: 1,
      drawerSeat: 0,
      stage: 'drawing',
      scores: { 0: 0, 1: 0 },
      rerollsUsed: 0,
      turnStartedAt: serverTimestamp(),
      usedTopics: null,
      drawingUrl: null,
      guessText: null,
      revealedTopicId: null,
      outcome: null,
      punishmentId: null,
      gallery: null,
    });
  }

  async setSecretTopic(
    code: string,
    turn: number,
    topicId: string,
    reroll: boolean,
  ): Promise<void> {
    await set(ref(this.db, this.secretPath(code)), { turn, topicId });
    const updates: Record<string, unknown> = {
      [`usedTopics/${topicId}`]: true,
    };
    if (reroll) updates['rerollsUsed'] = 1;
    await update(ref(this.db, this.publicPath(code)), updates);
  }

  async sendDrawing(code: string, drawingUrl: string): Promise<void> {
    await update(ref(this.db, this.publicPath(code)), {
      drawingUrl,
      stage: 'guessing',
    });
  }

  async lockInGuess(code: string, guessText: string): Promise<void> {
    await update(ref(this.db, this.publicPath(code)), {
      guessText: guessText.trim(),
    });
  }

  async revealAnswer(code: string, topicId: string): Promise<void> {
    await update(ref(this.db, this.publicPath(code)), {
      revealedTopicId: topicId,
      stage: 'revealed',
    });
  }

  async confirmOutcome(
    code: string,
    entry: OnlineGalleryEntry,
    nextScores: { 0: number; 1: number },
  ): Promise<void> {
    await update(ref(this.db, this.publicPath(code)), {
      outcome: entry.guessed ? 'guessed' : 'missed',
      punishmentId: entry.punishmentId ?? null,
      scores: nextScores,
      stage: 'scored',
      [`gallery/${entry.turn}`]: entry,
    });
  }

  async nextTurn(
    code: string,
    finished: boolean,
    nextTurnNumber: number,
    nextDrawerSeat: 0 | 1,
  ): Promise<void> {
    if (finished) {
      await update(ref(this.db, this.publicPath(code)), { status: 'finished' });
      return;
    }
    await update(ref(this.db, this.publicPath(code)), {
      turn: nextTurnNumber,
      drawerSeat: nextDrawerSeat,
      stage: 'drawing',
      rerollsUsed: 0,
      turnStartedAt: serverTimestamp(),
      drawingUrl: null,
      guessText: null,
      revealedTopicId: null,
      outcome: null,
      punishmentId: null,
    });
  }
}

import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { VIETNAMESE_FEEDBACK } from '../../couple-party/party-feedback';
import type { PartyRoom } from '../../couple-party/party-connection';

interface GameRouteMeta {
  label: string;
  path: string;
}

const GAME_ROUTES: Readonly<Record<string, GameRouteMeta>> = {
  caro: { label: 'Cờ Caro', path: '/games/caro' },
  'o-an-quan': { label: 'Ô Ăn Quan', path: '/games/o-an-quan' },
  'couple-questions': { label: 'Couple Games', path: '/games/party' },
  'puzzle-battle': { label: 'Couple Games', path: '/games/party' },
};

@Component({
  selector: 'app-online-room-panel',
  imports: [FormsModule, RouterLink],
  templateUrl: './online-room-panel.html',
  styleUrl: './online-room-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnlineRoomPanel {
  readonly room = input<PartyRoom | null>(null);
  readonly status = input<'connecting' | 'online' | 'offline'>('connecting');
  readonly error = input('');
  readonly expectedGame = input.required<'caro' | 'o-an-quan'>();
  readonly gameTitle = input.required<string>();
  readonly invitePath = input.required<string>();
  readonly theme = input<'rose' | 'wood'>('rose');
  readonly subtitle = input('Tạo phòng riêng và gửi liên kết cho người ấy để cùng chơi trực tuyến.');
  readonly readyHint = input('Cả hai cùng bấm Sẵn sàng để bắt đầu ván đấu.');

  readonly createRoom = output<void>();
  readonly joinRoom = output<string>();
  readonly readyClick = output<void>();
  readonly rematchClick = output<void>();
  readonly leaveRoom = output<void>();

  protected readonly joinInput = signal('');
  protected readonly copied = signal(false);
  protected readonly online = computed(() => this.status() === 'online');

  protected readonly wrongGameMeta = computed<GameRouteMeta | null>(() => {
    const current = this.room();
    if (!current || current.game === this.expectedGame()) return null;
    return GAME_ROUTES[current.game] ?? { label: 'Couple Games', path: '/games/party' };
  });

  protected readonly localizedError = computed(() => {
    const msg = this.error();
    if (!msg) return '';
    return VIETNAMESE_FEEDBACK[msg] ?? msg;
  });

  protected readonly inviteUrl = computed(() => {
    const current = this.room();
    if (!current) return '';
    const origin = typeof location !== 'undefined' ? location.origin : 'https://plocandnhi.web.app';
    return new URL(`${this.invitePath()}?room=${current.room}`, origin).href;
  });

  protected readonly selfReady = computed(() => {
    const current = this.room();
    return current ? current.players[current.seat]?.ready === true : false;
  });

  protected readonly partnerReady = computed(() => {
    const current = this.room();
    if (!current || current.players.length < 2) return false;
    return current.players[1 - current.seat]?.ready === true;
  });

  protected async copyInvite(): Promise<void> {
    const url = this.inviteUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2200);
    } catch {
      this.copied.set(false);
    }
  }

  protected onJoinSubmit(): void {
    const value = this.joinInput().trim();
    if (!value) return;
    this.joinRoom.emit(value);
  }
}

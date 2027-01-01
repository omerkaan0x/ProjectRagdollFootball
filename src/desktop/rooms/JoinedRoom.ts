import type { PeerTuning } from '../../config/PeerTuning';
import { encode, type ClientMessage } from '../../network/messages';
import { GuestLine } from '../peer/GuestLine';
import type { LobbyId, Platform } from '../platform/Platform';
import type { RoomOffer } from './RoomFinder';
import type { Stay, StayEvents } from './Stay';

/** The room of a friend: the match runs on their computer, and this one only passes messages on. */
export class JoinedRoom implements Stay {
  readonly lobby: LobbyId;
  private line: GuestLine | null = null;
  private stopListening: () => void = () => undefined;
  private isInLobby = false;
  private isOver = false;

  constructor(
    private readonly platform: Platform,
    private readonly offer: RoomOffer,
    private readonly tuning: PeerTuning,
    private readonly events: StayEvents,
  ) {
    this.lobby = offer.lobby;
  }

  start(): void {
    void this.enter();
  }

  receive(message: ClientMessage): void {
    this.line?.send(encode(message));
  }

  leave(): void {
    this.isOver = true;
    this.stopListening();
    this.line?.hangUp();
    this.line = null;
    if (this.isInLobby) this.platform.lobbies.leave(this.lobby);
  }

  private async enter(): Promise<void> {
    const { lobbies, lines } = this.platform;
    this.isInLobby = await lobbies.enter(this.lobby);
    if (this.isOver) {
      if (this.isInLobby) lobbies.leave(this.lobby);
      return;
    }
    if (!this.isInLobby) {
      this.events.onEnd('closed');
      return;
    }
    const host = lobbies.ownerOf(this.lobby);
    // The platform would make somebody else the owner, but the match is gone with the host.
    this.stopListening = lobbies.listen({
      onLeft: (lobby, peer) => lobby === this.lobby && peer === host && this.events.onEnd('closed'),
    });
    const line = new GuestLine(lines, host, this.tuning, {
      onOpen: () => line.send(encode({ type: 'join', code: this.offer.room.code, key: null })),
      onMessage: this.events.onMessage,
      onEnd: this.events.onEnd,
    });
    this.line = line;
  }
}

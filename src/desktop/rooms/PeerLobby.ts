import type { PeerTuning } from '../../config/PeerTuning';
import { encode, type ClientMessage, type RefusalReason, type ServerMessage } from '../../network/messages';
import type { RoomSettings } from '../../room/RoomSettings';
import type { Seat } from '../../server/lobby/RunningRoom';
import type { PlayerConnection } from '../../server/PlayerConnection';
import { isRecord } from '../../shared/isRecord';
import type { LobbyId, PeerId, Platform } from '../platform/Platform';
import { HostedRoom, type MatchHost } from './HostedRoom';
import { JoinedRoom } from './JoinedRoom';
import { RoomFinder } from './RoomFinder';
import type { Stay, StayEvents } from './Stay';

export interface PeerLobbySetup {
  readonly platform: Platform;
  /** A match server of its own for every room that the player opens. */
  readonly openHost: () => MatchHost;
  /** See `RoomAdvert`. */
  readonly build: string;
  readonly tuning: PeerTuning;
}

export interface PeerLobbyEvents {
  /** The player is invited into the room with this code, which is in the list that the page has. */
  readonly onInvitation: (code: string) => void;
  /** The player wants to get into a room, but the page shows something else. */
  readonly onPageMissing: () => void;
}

/**
 * Speaks with the page exactly as the lobby of the match server does, so the page does not notice the difference: the
 * list has the rooms of friends, an own room runs on this computer, and all others are reached through the platform.
 */
export class PeerLobby {
  private readonly finder: RoomFinder;
  private page: PlayerConnection | null = null;
  private stay: Stay | null = null;
  /** Tells the current stay from older ones, which may still have something to say. */
  private stays = 0;
  private invitation: LobbyId | null = null;

  constructor(
    private readonly setup: PeerLobbySetup,
    private readonly events: PeerLobbyEvents,
  ) {
    this.finder = new RoomFinder(setup.platform, setup.tuning, () => this.showRooms());
    setup.platform.friends.listen({
      // A player in a room is not disturbed, but finds the other one in the list later on.
      onInvited: (lobby) => (this.stay ? this.finder.addInvitation(lobby) : this.propose(lobby)),
      onFollow: (lobby) => this.follow(lobby),
    });
  }

  /** There is only one page. A new one takes the place of the last, which may not have left yet. */
  enter(page: PlayerConnection): Seat<ClientMessage> {
    this.endStay();
    this.page = page;
    this.lookAround();
    const isCurrent = (): boolean => this.page === page;
    return {
      receive: (message) => isCurrent() && this.receive(message),
      leave: () => {
        if (!isCurrent()) return;
        this.page = null;
        this.endStay();
        this.finder.stop();
      },
    };
  }

  /** `false` if there is no room to invite to. */
  invite(friend: PeerId): boolean {
    const lobby = this.stay?.lobby;
    return lobby ? this.setup.platform.friends.invite(lobby, friend) : false;
  }

  /** The player has already said yes outside of the game, so they leave the room they are in. */
  follow(lobby: LobbyId): void {
    if (this.stay?.lobby === lobby) return;
    this.propose(lobby);
    if (this.stay) {
      this.endStay();
      this.lookAround();
    }
    if (!this.page) this.events.onPageMissing();
  }

  private propose(lobby: LobbyId): void {
    this.invitation = lobby;
    this.finder.addInvitation(lobby);
    this.passInvitation();
  }

  private receive(message: ClientMessage): void {
    switch (message.type) {
      case 'open':
        if (!this.stay) this.host(message.settings);
        return;
      case 'join':
        if (!this.stay) this.join(message.code);
        return;
      case 'leave':
        this.endStay();
        this.lookAround();
        return;
      default:
        this.stay?.receive(message);
    }
  }

  private host(settings: RoomSettings): void {
    const { platform, openHost, build, tuning } = this.setup;
    this.begin((events) => new HostedRoom({ platform, host: openHost(), build, tuning, settings }, events));
  }

  private join(code: string): void {
    const offer = this.finder.offers.find(({ room }) => room.code === code);
    if (!offer) this.refuse('closed');
    else if (offer.build !== this.setup.build) this.refuse('otherVersion');
    else this.begin((events) => new JoinedRoom(this.setup.platform, offer, this.setup.tuning, events));
  }

  private begin(create: (events: StayEvents) => Stay): void {
    const own = ++this.stays;
    const isCurrent = (): boolean => own === this.stays;
    this.finder.stop();
    this.invitation = null;
    this.stay = create({
      onMessage: (data) => isCurrent() && this.passOn(data),
      onEnd: (reason) => isCurrent() && this.sendBack(reason),
    });
    this.stay.start();
  }

  private passOn(data: string | Uint8Array): void {
    const type = typeof data === 'string' ? typeOf(data) : null;
    // The host's computer only knows its own room.
    if (type === 'rooms') return;
    this.page?.send(data);
    if (type !== 'refused') return;
    this.endStay();
    this.lookAround();
  }

  private sendBack(reason: RefusalReason): void {
    this.endStay();
    this.refuse(reason);
    this.lookAround();
  }

  private endStay(): void {
    const { stay } = this;
    this.stays++;
    this.stay = null;
    stay?.leave();
  }

  private lookAround(): void {
    this.finder.start();
    this.showRooms();
  }

  private showRooms(): void {
    if (this.stay) return;
    this.tell({ type: 'rooms', rooms: this.finder.offers.map(({ room }) => room) });
    this.passInvitation();
  }

  /** As soon as it is known what the room is like. */
  private passInvitation(): void {
    const offer = this.finder.offers.find(({ lobby }) => lobby === this.invitation);
    if (!offer || !this.page || this.stay) return;
    this.invitation = null;
    this.events.onInvitation(offer.room.code);
  }

  private refuse(reason: RefusalReason): void {
    this.tell({ type: 'refused', reason });
  }

  private tell(message: ServerMessage): void {
    this.page?.send(encode(message));
  }
}

const typeOf = (text: string): unknown => {
  try {
    const message: unknown = JSON.parse(text);
    return isRecord(message) ? message.type : null;
  } catch {
    return null;
  }
};

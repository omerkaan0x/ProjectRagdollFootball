import type { PeerTuning } from '../../config/PeerTuning';
import type { LobbyId, Platform } from '../platform/Platform';
import { readAdvert, type RoomAdvert } from './advert';

export interface RoomOffer extends RoomAdvert {
  readonly lobby: LobbyId;
}

/** Keeps an eye on the rooms that the player can get into: those of friends and those they are invited to. */
export class RoomFinder {
  private readonly invitations = new Set<LobbyId>();
  private known: readonly RoomOffer[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly platform: Platform,
    private readonly tuning: PeerTuning,
    private readonly onChange: () => void,
  ) {
    platform.lobbies.listen({
      onDescribed: (lobby, exists) => {
        if (!exists) this.invitations.delete(lobby);
        this.review();
      },
    });
  }

  get offers(): readonly RoomOffer[] {
    return this.known;
  }

  /** Until `stop`. */
  start(): void {
    this.stop();
    this.timer = setInterval(() => this.search(), this.tuning.searchInterval * 1000);
    this.search();
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  addInvitation(lobby: LobbyId): void {
    this.invitations.add(lobby);
    this.platform.lobbies.refresh(lobby);
  }

  private get lobbies(): ReadonlySet<LobbyId> {
    return new Set([...this.platform.friends.lobbies, ...this.invitations]);
  }

  private search(): void {
    this.lobbies.forEach((lobby) => this.platform.lobbies.refresh(lobby));
    this.review();
  }

  private review(): void {
    const offers = [...this.lobbies].flatMap((lobby): RoomOffer[] => {
      const advert = readAdvert((key) => this.platform.lobbies.read(lobby, key));
      return advert ? [{ lobby, ...advert }] : [];
    });
    if (JSON.stringify(offers) === JSON.stringify(this.known)) return;
    this.known = offers;
    this.onChange();
  }
}

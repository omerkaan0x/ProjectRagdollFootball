import { Listeners } from '../../shared/Listeners';
import type { Friend, FriendEvents, Friends, LobbyId, PeerId } from '../platform/Platform';
import type { SteamCallbacks } from './SteamCallbacks';
import type { SteamInterface, SteamLibrary } from './steamLibrary';

/** `k_EFriendFlagImmediate`: real friends, without blocked players and open requests. */
const REAL_FRIENDS = 4;
/** `EPersonaState`: offline and invisible. Nobody else would see an invitation. */
const AWAY_STATES: readonly number[] = [0, 7];
/** `FriendGameInfo_t` */
const GAME = { size: 24, lobby: 16 } as const;
/** `LobbyInvite_t` */
const INVITE = { callback: 503, lobby: 8 } as const;
/** `GameLobbyJoinRequested_t` */
const JOIN_REQUEST = { callback: 333, lobby: 0 } as const;

export class SteamFriends implements Friends {
  private readonly friends: SteamInterface;
  private readonly matchmaking: SteamInterface;
  private readonly events = new Listeners<FriendEvents>();

  constructor(
    private readonly library: SteamLibrary,
    callbacks: SteamCallbacks,
  ) {
    this.friends = library.friends();
    this.matchmaking = library.matchmaking();
    callbacks.on(INVITE.callback, (data) => {
      const lobby = String(data.readBigUInt64LE(INVITE.lobby));
      this.events.tell(({ onInvited }) => onInvited(lobby));
    });
    callbacks.on(JOIN_REQUEST.callback, (data) => {
      const lobby = String(data.readBigUInt64LE(JOIN_REQUEST.lobby));
      this.events.tell(({ onFollow }) => onFollow(lobby));
    });
  }

  get ownName(): string {
    return this.library.ownName(this.friends);
  }

  get online(): readonly Friend[] {
    return this.ids
      .filter((id) => !AWAY_STATES.includes(this.library.friendState(this.friends, id)))
      .map((id) => ({
        id: String(id),
        name: this.library.friendName(this.friends, id),
        isPlaying: this.gameOf(id) !== null,
      }));
  }

  get lobbies(): readonly LobbyId[] {
    return this.ids.flatMap((id) => {
      const lobby = this.gameOf(id)?.readBigUInt64LE(GAME.lobby);
      return lobby ? [String(lobby)] : [];
    });
  }

  invite(lobby: LobbyId, friend: PeerId): boolean {
    return this.library.inviteToLobby(this.matchmaking, BigInt(lobby), BigInt(friend));
  }

  listen(events: FriendEvents): () => void {
    return this.events.add(events);
  }

  private get ids(): readonly bigint[] {
    const length = this.library.friendCount(this.friends, REAL_FRIENDS);
    return Array.from({ length }, (_, index) => BigInt(this.library.friendAt(this.friends, index, REAL_FRIENDS)));
  }

  private gameOf(id: bigint): Buffer | null {
    const game = Buffer.alloc(GAME.size);
    return this.library.friendGame(this.friends, id, game) ? game : null;
  }
}

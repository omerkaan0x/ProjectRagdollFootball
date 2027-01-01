import { Listeners } from '../../shared/Listeners';
import type { LobbyId, PeerId, PeerLobbies, PeerLobbyEvents } from '../platform/Platform';
import type { SteamCallbacks } from './SteamCallbacks';
import type { SteamInterface, SteamLibrary } from './steamLibrary';

/** `k_ELobbyTypeFriendsOnly`. */
const FRIENDS_ONLY = 1;
/** `LobbyCreated_t` */
const CREATED = { callback: 513, size: 16, result: 0, lobby: 8, success: 1 } as const;
/** `LobbyEnter_t` */
const ENTERED = { callback: 504, size: 24, response: 16, success: 1 } as const;
/** `LobbyDataUpdate_t` */
const DATA_UPDATE = { callback: 505, lobby: 0, success: 16 } as const;
/** `LobbyChatUpdate_t`: somebody has come or gone. */
const MEMBER_UPDATE = { callback: 506, lobby: 0, member: 8, change: 24, entered: 1 } as const;

export class SteamLobbies implements PeerLobbies {
  private readonly matchmaking: SteamInterface;
  private readonly events = new Listeners<PeerLobbyEvents>();

  constructor(
    private readonly library: SteamLibrary,
    private readonly callbacks: SteamCallbacks,
  ) {
    this.matchmaking = library.matchmaking();
    callbacks.on(DATA_UPDATE.callback, (data) => {
      const lobby = String(data.readBigUInt64LE(DATA_UPDATE.lobby));
      const exists = data[DATA_UPDATE.success] !== 0;
      this.events.tell(({ onDescribed }) => onDescribed?.(lobby, exists));
    });
    callbacks.on(MEMBER_UPDATE.callback, (data) => {
      const lobby = String(data.readBigUInt64LE(MEMBER_UPDATE.lobby));
      const member = String(data.readBigUInt64LE(MEMBER_UPDATE.member));
      // There are several ways to leave, from saying so to losing the connection to Steam.
      const hasEntered = (data.readUInt32LE(MEMBER_UPDATE.change) & MEMBER_UPDATE.entered) !== 0;
      this.events.tell(({ onEntered, onLeft }) => (hasEntered ? onEntered : onLeft)?.(lobby, member));
    });
  }

  async create(places: number): Promise<LobbyId | null> {
    const call = this.library.createLobby(this.matchmaking, FRIENDS_ONLY, places);
    const answer = await this.callbacks.answer(call, CREATED.callback, CREATED.size);
    if (answer?.readInt32LE(CREATED.result) !== CREATED.success) return null;
    return String(answer.readBigUInt64LE(CREATED.lobby));
  }

  async enter(lobby: LobbyId): Promise<boolean> {
    const call = this.library.joinLobby(this.matchmaking, BigInt(lobby));
    const answer = await this.callbacks.answer(call, ENTERED.callback, ENTERED.size);
    return answer?.readUInt32LE(ENTERED.response) === ENTERED.success;
  }

  leave(lobby: LobbyId): void {
    this.library.leaveLobby(this.matchmaking, BigInt(lobby));
  }

  ownerOf(lobby: LobbyId): PeerId {
    return String(this.library.lobbyOwner(this.matchmaking, BigInt(lobby)));
  }

  membersOf(lobby: LobbyId): readonly PeerId[] {
    const id = BigInt(lobby);
    const length = this.library.memberCount(this.matchmaking, id);
    return Array.from({ length }, (_, index) => String(this.library.memberAt(this.matchmaking, id, index)));
  }

  describe(lobby: LobbyId, description: Readonly<Record<string, string>>): void {
    for (const [key, value] of Object.entries(description)) this.library.setLobbyData(this.matchmaking, BigInt(lobby), key, value);
  }

  read(lobby: LobbyId, key: string): string {
    return this.library.lobbyData(this.matchmaking, BigInt(lobby), key);
  }

  refresh(lobby: LobbyId): void {
    this.library.requestLobbyData(this.matchmaking, BigInt(lobby));
  }

  listen(events: PeerLobbyEvents): () => void {
    return this.events.add(events);
  }
}

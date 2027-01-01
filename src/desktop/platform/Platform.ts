/** The account of a player, as text: it has more digits than a number can hold. */
export type PeerId = string;
export type LobbyId = string;

export type StopListening = () => void;

export interface PeerLineEvents {
  /** Somebody new wants to talk. Nothing of it is heard before `accept`. */
  readonly onKnock: (peer: PeerId) => void;
  readonly onMessage: (peer: PeerId, bytes: Uint8Array) => void;
  /** There is no way to the other computer, or not any more. */
  readonly onBreak: (peer: PeerId) => void;
}

/** Messages straight from one computer to another. */
export interface PeerLines {
  /** Reliable messages arrive in order. All others may get lost, but never hold anything up. */
  send(peer: PeerId, bytes: Uint8Array, isReliable: boolean): void;
  accept(peer: PeerId): void;
  listen(events: PeerLineEvents): StopListening;
}

export interface PeerLobbyEvents {
  /** What the lobby says about itself is known now, or has changed. `exists` is `false` once it is gone. */
  readonly onDescribed?: (lobby: LobbyId, exists: boolean) => void;
  readonly onEntered?: (lobby: LobbyId, peer: PeerId) => void;
  readonly onLeft?: (lobby: LobbyId, peer: PeerId) => void;
}

/** Where players of the same room are together on the platform, so that friends can see and invite each other. */
export interface PeerLobbies {
  /** Only for friends and invited players. `null` if the platform does not want to. */
  create(places: number): Promise<LobbyId | null>;
  /** `false` if the lobby is gone, full or not for this player. */
  enter(lobby: LobbyId): Promise<boolean>;
  leave(lobby: LobbyId): void;
  /** Both only from inside. */
  ownerOf(lobby: LobbyId): PeerId;
  membersOf(lobby: LobbyId): readonly PeerId[];
  /** Only for the owner. Everybody who sees the lobby can read it. */
  describe(lobby: LobbyId, description: Readonly<Record<string, string>>): void;
  /** Empty if unknown. */
  read(lobby: LobbyId, key: string): string;
  /** Asks for the description of a lobby from the outside. The answer is `onDescribed`. */
  refresh(lobby: LobbyId): void;
  listen(events: PeerLobbyEvents): StopListening;
}

export interface Friend {
  readonly id: PeerId;
  readonly name: string;
  /** In any game. */
  readonly isPlaying: boolean;
}

export interface FriendEvents {
  readonly onInvited: (lobby: LobbyId) => void;
  /** The player has accepted an invitation, or joined a friend, outside of the game. */
  readonly onFollow: (lobby: LobbyId) => void;
}

export interface Friends {
  readonly ownName: string;
  /** Those who can be reached at the moment. */
  readonly online: readonly Friend[];
  /** Where they are, in this game or an unknown one. */
  readonly lobbies: readonly LobbyId[];
  invite(lobby: LobbyId, friend: PeerId): boolean;
  listen(events: FriendEvents): StopListening;
}

/** What the exe needs from the shop it is sold in. `SteamPlatform` is the only one so far. */
export interface Platform {
  readonly lines: PeerLines;
  readonly lobbies: PeerLobbies;
  readonly friends: Friends;
}

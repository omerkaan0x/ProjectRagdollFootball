import type {
  Friend,
  FriendEvents,
  LobbyId,
  PeerId,
  PeerLineEvents,
  PeerLobbyEvents,
  Platform,
} from '../../src/desktop/platform/Platform';
import { Listeners } from '../../src/shared/Listeners';

/** Milliseconds from one computer to another. */
const TRAVEL_TIME = 20;

interface FakeLobby {
  readonly members: PeerId[];
  description: Readonly<Record<string, string>>;
}

/** Stands in for Steam: several computers whose players are all friends of each other. */
export class FakePeers {
  readonly computers = new Map<PeerId, FakeComputer>();
  readonly lobbies = new Map<LobbyId, FakeLobby>();
  /** Computers whose messages get lost, in both directions. */
  readonly offline = new Set<PeerId>();
  /** Whether messages that may get lost do so. */
  isLossy = false;
  private opened = 0;

  add(id: PeerId): FakeComputer {
    const computer = new FakeComputer(this, id);
    this.computers.set(id, computer);
    return computer;
  }

  nextLobby(): LobbyId {
    return `lobby-${++this.opened}`;
  }

  tellLobbies(say: (events: PeerLobbyEvents) => void): void {
    this.computers.forEach(({ lobbyEvents }) => lobbyEvents.tell(say));
  }

  leave(lobby: LobbyId, peer: PeerId): void {
    const members = this.lobbies.get(lobby)?.members;
    if (!members?.includes(peer)) return;
    members.splice(members.indexOf(peer), 1);
    if (members.length === 0) this.lobbies.delete(lobby);
    this.tellLobbies(({ onLeft }) => onLeft?.(lobby, peer));
  }

  deliver(from: PeerId, to: PeerId, bytes: Uint8Array, isReliable: boolean): void {
    if (this.isLossy && !isReliable) return;
    setTimeout(() => {
      if (!this.offline.has(from) && !this.offline.has(to)) this.computers.get(to)?.arrive(from, bytes);
    }, TRAVEL_TIME);
  }
}

export class FakeComputer implements Platform {
  readonly lobbyEvents = new Listeners<PeerLobbyEvents>();
  readonly friendEvents = new Listeners<FriendEvents>();
  private readonly lineEvents = new Listeners<PeerLineEvents>();
  private readonly accepted = new Set<PeerId>();
  private readonly held: [from: PeerId, bytes: Uint8Array][] = [];
  /** Steam can have trouble of its own. */
  canOpenLobbies = true;

  constructor(
    private readonly peers: FakePeers,
    readonly id: PeerId,
  ) {}

  readonly lines: Platform['lines'] = {
    send: (peer, bytes, isReliable) => {
      this.accepted.add(peer);
      this.peers.deliver(this.id, peer, bytes, isReliable);
    },
    accept: (peer) => {
      this.accepted.add(peer);
      const waiting = this.held.filter(([from]) => from === peer);
      this.held.splice(0, this.held.length, ...this.held.filter(([from]) => from !== peer));
      waiting.forEach(([from, bytes]) => this.arrive(from, bytes));
    },
    listen: (events) => this.lineEvents.add(events),
  };

  readonly lobbies: Platform['lobbies'] = {
    create: async () => {
      if (!this.canOpenLobbies) return null;
      const lobby = this.peers.nextLobby();
      this.peers.lobbies.set(lobby, { members: [this.id], description: {} });
      return lobby;
    },
    enter: async (lobby) => {
      const members = this.peers.lobbies.get(lobby)?.members;
      members?.push(this.id);
      this.peers.tellLobbies(({ onEntered }) => onEntered?.(lobby, this.id));
      return members !== undefined;
    },
    leave: (lobby) => this.peers.leave(lobby, this.id),
    ownerOf: (lobby) => this.peers.lobbies.get(lobby)!.members[0]!,
    membersOf: (lobby) => this.peers.lobbies.get(lobby)?.members ?? [],
    describe: (lobby, description) => {
      this.peers.lobbies.get(lobby)!.description = description;
      this.peers.tellLobbies(({ onDescribed }) => onDescribed?.(lobby, true));
    },
    read: (lobby, key) => this.peers.lobbies.get(lobby)?.description[key] ?? '',
    refresh: (lobby) =>
      void setTimeout(() => this.lobbyEvents.tell(({ onDescribed }) => onDescribed?.(lobby, this.peers.lobbies.has(lobby))), TRAVEL_TIME),
    listen: (events) => this.lobbyEvents.add(events),
  };

  get friends(): Platform['friends'] {
    const others = [...this.peers.computers.keys()].filter((id) => id !== this.id);
    return {
      ownName: this.id,
      online: others.map((id): Friend => ({ id, name: id, isPlaying: false })),
      lobbies: [...this.peers.lobbies].filter(([, { members }]) => members.some((id) => others.includes(id))).map(([id]) => id),
      invite: (lobby, friend) => {
        this.peers.computers.get(friend)?.friendEvents.tell(({ onInvited }) => onInvited(lobby));
        return true;
      },
      listen: (events) => this.friendEvents.add(events),
    };
  }

  /** The program has ended without saying goodbye. Steam notices that. */
  crash(): void {
    this.peers.computers.delete(this.id);
    for (const lobby of this.peers.lobbies.keys()) this.peers.leave(lobby, this.id);
  }

  arrive(from: PeerId, bytes: Uint8Array): void {
    if (this.accepted.has(from)) this.lineEvents.tell(({ onMessage }) => onMessage(from, bytes));
    else {
      this.held.push([from, bytes]);
      this.lineEvents.tell(({ onKnock }) => onKnock(from));
    }
  }

  breakLine(peer: PeerId): void {
    this.lineEvents.tell(({ onBreak }) => onBreak(peer));
  }
}

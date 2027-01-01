import type { NetworkTuning } from '../config/NetworkTuning';
import type { RoomSettings } from '../room/RoomSettings';
import type { RoomState } from '../room/RoomState';
import type { RoomSummary } from '../room/RoomSummary';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { SimulationSnapshot } from '../simulation/SimulationSnapshot';
import type { Team } from '../simulation/Team';
import { decodeUpdate } from './codec/matchUpdate';
import type { SnapshotCodec } from './codec/SnapshotCodec';
import { decodeServerMessage, encode, type ClientMessage, type RefusalReason, type ServerMessage } from './messages';
import type { MessageData, OpenTransport, Transport } from './transport/Transport';

export interface MatchEvents {
  /** All rooms, as long as the client is in none: after every connection, after leaving a room and with every change. */
  readonly onRooms: (rooms: readonly RoomSummary[]) => void;
  /** The client has no room: it did not get in, was kicked, or the room has broken down. */
  readonly onRefuse: (reason: RefusalReason) => void;
  /** `key`: for `joinRoom`, if this client has opened the room. */
  readonly onEnter: (code: string, key: string | null) => void;
  /** Follows `onEnter`. The client is a new player in every room. */
  readonly onJoin: (playerId: string) => void;
  /** Who is there and whether a match is running. */
  readonly onRoom: (room: RoomState) => void;
  /** `acknowledged` is the last command of this player that is part of the snapshot. */
  readonly onSnapshot: (snapshot: SimulationSnapshot, acknowledged: number) => void;
  readonly onDisconnect: () => void;
  /** The answer to `ping`: seconds for the way to the server and back. */
  readonly onPong?: (roundTrip: number) => void;
}

/** The client's side of the network: speaks with the lobby and the room and keeps trying when the connection is lost. */
export class MatchConnection {
  private transport: Transport | null = null;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private lastRoundTrip: number | null = null;
  private lastConfirmed = -Infinity;

  constructor(
    private readonly url: string,
    private readonly openTransport: OpenTransport,
    private readonly codec: SnapshotCodec,
    private readonly tuning: Pick<NetworkTuning, 'retryDelay' | 'ticksPerConfirmation'>,
    private readonly events: MatchEvents,
  ) {}

  open(): void {
    this.lastRoundTrip = null;
    this.transport = this.openTransport(this.url, {
      onMessage: (data) => this.receive(data),
      onClose: () => {
        this.events.onDisconnect();
        this.retry = setTimeout(() => this.open(), this.tuning.retryDelay * 1000);
      },
    });
  }

  /** Opens a room and enters it. */
  openRoom(settings: RoomSettings): void {
    this.post({ type: 'open', settings });
  }

  /** With the `key` from `onEnter` the one who has opened the room is its host again. */
  joinRoom(code: string, key: string | null): void {
    this.post({ type: 'join', code, key });
  }

  leaveRoom(): void {
    this.post({ type: 'leave' });
  }

  /** Has to follow every `onJoin`. */
  introduce(name: string): void {
    this.post({ type: 'name', name });
  }

  chooseTeam(team: Team): void {
    this.post({ type: 'team', team });
  }

  setReady(isReady: boolean): void {
    this.post({ type: 'ready', isReady });
  }

  /** This and the next two: only for the host. */
  startMatch(): void {
    this.post({ type: 'start' });
  }

  kick(playerId: string): void {
    this.post({ type: 'kick', playerId });
  }

  changeSettings(settings: RoomSettings): void {
    this.post({ type: 'settings', settings });
  }

  send(sequence: number, command: PlayerCommand): void {
    this.post({ type: 'command', sequence, command });
  }

  ping(): void {
    this.post({ type: 'ping', sentAt: performance.now(), roundTrip: this.lastRoundTrip });
  }

  close(): void {
    clearTimeout(this.retry);
    this.transport?.close();
    this.transport = null;
  }

  private post(message: ClientMessage): void {
    this.transport?.send(encode(message));
  }

  private receive(data: MessageData): void {
    if (typeof data === 'string') {
      this.handle(decodeServerMessage(data));
      return;
    }
    const update = decodeUpdate(new Uint8Array(data));
    const snapshot = this.codec.decode(update.snapshot);
    this.confirm(snapshot.tick);
    this.events.onSnapshot(snapshot, update.acknowledged);
  }

  private confirm(tick: number): void {
    if (tick - this.lastConfirmed < this.tuning.ticksPerConfirmation) return;
    this.lastConfirmed = tick;
    this.post({ type: 'seen', tick });
  }

  private handle(message: ServerMessage): void {
    switch (message.type) {
      case 'rooms':
        this.events.onRooms(message.rooms);
        break;
      case 'refused':
        this.events.onRefuse(message.reason);
        break;
      case 'entered':
        this.events.onEnter(message.code, message.key);
        break;
      case 'welcome':
        // Every room counts its own ticks.
        this.lastConfirmed = -Infinity;
        this.events.onJoin(message.playerId);
        break;
      case 'room':
        this.events.onRoom(message.room);
        break;
      case 'pong':
        this.lastRoundTrip = (performance.now() - message.sentAt) / 1000;
        this.events.onPong?.(this.lastRoundTrip);
    }
  }
}

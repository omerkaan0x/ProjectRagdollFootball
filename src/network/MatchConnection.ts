import type { NetworkTuning } from '../config/NetworkTuning';
import type { RoomState } from '../room/RoomState';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { SimulationSnapshot } from '../simulation/SimulationSnapshot';
import type { Team } from '../simulation/Team';
import { decodeUpdate } from './codec/matchUpdate';
import type { SnapshotCodec } from './codec/SnapshotCodec';
import { ROOM_FULL, decodeServerMessage, encode, type ClientMessage, type ServerMessage } from './messages';
import type { MessageData, OpenTransport, Transport } from './transport/Transport';

export type DisconnectReason = 'full' | 'unreachable';

export interface MatchEvents {
  /** Also called after every reconnection, with a new player. */
  readonly onJoin: (playerId: string) => void;
  /** Who is there and whether a match is running. */
  readonly onRoom: (room: RoomState) => void;
  /** `acknowledged` is the last command of this player that is part of the snapshot. */
  readonly onSnapshot: (snapshot: SimulationSnapshot, acknowledged: number) => void;
  readonly onDisconnect: (reason: DisconnectReason) => void;
  /** The answer to `ping`: seconds for the way to the server and back. */
  readonly onPong?: (roundTrip: number) => void;
}

/** The client's side of the network: enters the room and keeps trying when the connection is lost. */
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
    this.lastConfirmed = -Infinity;
    this.transport = this.openTransport(this.url, {
      onMessage: (data) => this.receive(data),
      onClose: (code) => {
        this.events.onDisconnect(code === ROOM_FULL ? 'full' : 'unreachable');
        this.retry = setTimeout(() => this.open(), this.tuning.retryDelay * 1000);
      },
    });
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
      case 'welcome':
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

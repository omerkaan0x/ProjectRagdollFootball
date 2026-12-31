import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { SimulationSnapshot } from '../simulation/SimulationSnapshot';
import { decodeUpdate } from './codec/matchUpdate';
import type { SnapshotCodec } from './codec/SnapshotCodec';
import { MATCH_FULL, decodeServerMessage, encode } from './messages';
import type { MessageData, OpenTransport, Transport } from './transport/Transport';

export type DisconnectReason = 'full' | 'unreachable';

export interface MatchEvents {
  /** Also called after every reconnection, with a new player. */
  readonly onJoin: (playerId: string) => void;
  /** `acknowledged` is the last command of this player that is part of the snapshot. */
  readonly onSnapshot: (snapshot: SimulationSnapshot, acknowledged: number) => void;
  readonly onDisconnect: (reason: DisconnectReason) => void;
  /** The answer to `ping`: seconds for the way to the server and back. */
  readonly onPong?: (roundTrip: number) => void;
}

/** The client's side of the network: joins the match and keeps trying when the connection is lost. */
export class MatchConnection {
  private transport: Transport | null = null;
  private retry: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly url: string,
    private readonly openTransport: OpenTransport,
    private readonly codec: SnapshotCodec,
    private readonly retryDelay: number,
    private readonly events: MatchEvents,
  ) {}

  open(): void {
    this.transport = this.openTransport(this.url, {
      onMessage: (data) => this.receive(data),
      onClose: (code) => {
        this.events.onDisconnect(code === MATCH_FULL ? 'full' : 'unreachable');
        this.retry = setTimeout(() => this.open(), this.retryDelay * 1000);
      },
    });
  }

  send(sequence: number, command: PlayerCommand): void {
    this.transport?.send(encode({ type: 'command', sequence, command }));
  }

  ping(): void {
    this.transport?.send(encode({ type: 'ping', sentAt: performance.now() }));
  }

  close(): void {
    clearTimeout(this.retry);
    this.transport?.close();
    this.transport = null;
  }

  private receive(data: MessageData): void {
    if (typeof data !== 'string') {
      const { snapshot, acknowledged } = decodeUpdate(new Uint8Array(data));
      this.events.onSnapshot(this.codec.decode(snapshot), acknowledged);
      return;
    }
    const message = decodeServerMessage(data);
    if (message.type === 'welcome') this.events.onJoin(message.playerId);
    else this.events.onPong?.((performance.now() - message.sentAt) / 1000);
  }
}

import { encodeUpdate } from '../network/codec/matchUpdate';
import type { SnapshotCodec } from '../network/codec/SnapshotCodec';
import { encode } from '../network/messages';
import type { MatchSimulation } from '../simulation/MatchSimulation';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import { CommandQueue } from './CommandQueue';
import type { Lineup } from './Lineup';

/** One client, no matter how it is connected. */
export interface PlayerConnection {
  send(data: string | Uint8Array): void;
}

export interface RoomSettings {
  readonly ticksPerSnapshot: number;
  readonly maxTicksWithoutInput: number;
}

interface Player {
  readonly connection: PlayerConnection;
  readonly commands: CommandQueue;
}

/** One match with its players: feeds their input to the simulation and tells everybody what happened. */
export class MatchRoom {
  private readonly players = new Map<string, Player>();
  private joined = 0;
  private ticksSinceSnapshot = 0;

  constructor(
    private readonly match: MatchSimulation,
    private readonly lineup: Lineup,
    private readonly codec: SnapshotCodec,
    private readonly settings: RoomSettings,
  ) {}

  get playerCount(): number {
    return this.players.size;
  }

  /** The id of the new player, or `null` when the match is full. */
  join(connection: PlayerConnection): string | null {
    const { characters } = this.match;
    const team = this.lineup.teamFor(characters.map((character) => character.team));
    if (!team) return null;
    // Part of every snapshot, so it is short.
    const id = String(++this.joined);
    const occupied = characters.map(({ ragdoll }) => ragdoll.part('pelvis').position());
    this.match.addCharacter({ id, team, ...this.lineup.placeFor(team, occupied) });
    this.players.set(id, { connection, commands: new CommandQueue(this.settings.maxTicksWithoutInput) });
    connection.send(encode({ type: 'welcome', playerId: id }));
    return id;
  }

  leave(id: string): void {
    if (!this.players.delete(id)) return;
    this.match.removeCharacter(id);
    if (this.players.size === 0) this.match.restart();
  }

  receive(id: string, sequence: number, command: PlayerCommand): void {
    this.players.get(id)?.commands.push(sequence, command);
  }

  /** An empty match stands still. */
  tick(): void {
    if (this.players.size === 0) return;
    this.match.step(new Map([...this.players].map(([id, { commands }]) => [id, commands.next()])));
    if (++this.ticksSinceSnapshot < this.settings.ticksPerSnapshot) return;
    this.ticksSinceSnapshot = 0;
    const snapshot = this.codec.encode(this.match.snapshot());
    for (const { connection, commands } of this.players.values()) {
      connection.send(encodeUpdate({ acknowledged: commands.acknowledged, snapshot }));
    }
  }
}

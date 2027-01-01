import { encodeUpdate } from '../network/codec/matchUpdate';
import type { SnapshotCodec } from '../network/codec/SnapshotCodec';
import type { MatchSimulation } from '../simulation/MatchSimulation';
import { startingPlace } from '../simulation/pitch/startingPlace';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { Score, Team } from '../simulation/Team';
import { CommandQueue } from './CommandQueue';
import type { StrikeReferee } from './StrikeReferee';

/** The players on the pitch: feeds their input to the simulation and puts its state into messages. */
export class LiveMatch {
  private readonly players = new Map<string, CommandQueue>();

  constructor(
    private readonly match: MatchSimulation,
    private readonly codec: SnapshotCodec,
    private readonly maxTicksWithoutInput: number,
    private readonly referee: StrikeReferee,
  ) {}

  get tick(): number {
    return this.match.tick;
  }

  get isEmpty(): boolean {
    return this.players.size === 0;
  }

  has(id: string): boolean {
    return this.players.has(id);
  }

  enter(id: string, team: Team): void {
    const occupied = this.match.characters.map(({ ragdoll }) => ragdoll.part('pelvis').position());
    this.match.addCharacter({ id, team, ...startingPlace({ id, team }, occupied) });
    this.players.set(id, new CommandQueue(this.maxTicksWithoutInput));
  }

  leave(id: string): void {
    if (!this.players.delete(id)) return;
    this.match.removeCharacter(id);
    this.referee.forget(id);
  }

  /** Takes everybody off the pitch and goes back to 0 – 0. */
  clear(): void {
    for (const id of [...this.players.keys()]) this.leave(id);
    this.match.restart();
  }

  receive(id: string, sequence: number, command: PlayerCommand): void {
    this.players.get(id)?.push(sequence, command);
  }

  step(): void {
    const { characters, ball, possession } = this.match;
    const contest = { players: characters, ball: ball.body.position(), ownerId: possession.ownerId };
    const commands = characters.map((player) => {
      const command = this.players.get(player.id)!.next();
      return [player.id, this.referee.judge(command, player, contest)] as const;
    });
    this.match.step(new Map(commands));
  }

  /** `null` while a goal is being celebrated: then is not the time to end the match. */
  get settledScore(): Score | null {
    return this.match.isCelebrating ? null : this.match.score;
  }

  /** The current state as a message for each client, whether it plays or only watches. */
  updates(): (id: string) => Uint8Array {
    const snapshot = this.codec.encode(this.match.snapshot());
    return (id) => encodeUpdate({ acknowledged: this.players.get(id)?.acknowledged ?? 0, snapshot });
  }
}

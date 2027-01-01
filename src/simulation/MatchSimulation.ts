import { ZERO, type Vec3 } from '../shared/math';
import type { Football } from './ball/Football';
import type { CharacterSpawn } from './character/createFootballCharacter';
import type { FootballCharacter } from './character/FootballCharacter';
import type { PhysicsWorld } from './physics/PhysicsWorld';
import type { GoalDetector } from './pitch/GoalDetector';
import type { PlacePicker } from './pitch/startingPlace';
import { IDLE_COMMAND, type PlayerCommand } from './PlayerCommand';
import type { MatchRule } from './rules/MatchRule';
import type { SimulationSnapshot } from './SimulationSnapshot';
import type { Score, Team } from './Team';

const CELEBRATION_TIME = 2.5;

export type CommandMap = ReadonlyMap<string, PlayerCommand>;

/** Knows who has the ball at the moment. */
export interface Possession {
  /** `null` while the ball belongs to nobody. */
  readonly ownerId: string | null;
}

/** Advances the match by fixed ticks. Runs the same in a browser, a test or a server. */
export class MatchSimulation {
  private ticks = 0;
  private readonly goalsOf: Record<Team, number> = { home: 0, away: 0 };
  private celebrating: Team | null = null;
  private celebrationLeft = 0;
  private kickOffs = 0;
  private readonly squad: FootballCharacter[] = [];

  constructor(
    private readonly world: PhysicsWorld,
    readonly ball: Football,
    readonly possession: Possession,
    private readonly createCharacter: (spawn: CharacterSpawn) => FootballCharacter,
    private readonly goals: GoalDetector,
    private readonly rules: readonly MatchRule[],
    private readonly placeAtKickOff: PlacePicker,
    readonly dt: number,
  ) {}

  /** How many ticks have passed. */
  get tick(): number {
    return this.ticks;
  }

  get characters(): readonly FootballCharacter[] {
    return this.squad;
  }

  get score(): Score {
    return { ...this.goalsOf };
  }

  /** Between a goal and the next kick-off. */
  get isCelebrating(): boolean {
    return this.celebrating !== null;
  }

  addCharacter(spawn: CharacterSpawn): void {
    if (this.squad.some(({ id }) => id === spawn.id)) throw new Error(`Player "${spawn.id}" is already in the match`);
    this.squad.push(this.createCharacter(spawn));
  }

  removeCharacter(id: string): void {
    const index = this.squad.findIndex((character) => character.id === id);
    if (index < 0) return;
    const [character] = this.squad.splice(index, 1);
    character!.leave(this.ball.body);
  }

  step(commands: CommandMap): void {
    for (const character of this.squad) {
      character.update(commands.get(character.id) ?? IDLE_COMMAND, this.ball.body, this.dt);
    }
    this.rules.forEach((rule) => rule.apply(this.squad, this.dt));
    this.ball.applyEnvironment(this.dt);
    this.world.step(this.dt);
    this.updateScore();
    this.ticks++;
  }

  resetBall(position: Vec3 = ZERO): void {
    this.celebrating = null;
    this.ball.placeAt(position);
  }

  /** Starts again at 0 – 0. The players stay. */
  restart(): void {
    this.goalsOf.home = this.goalsOf.away = 0;
    this.resetBall();
  }

  snapshot(): SimulationSnapshot {
    return {
      tick: this.tick,
      characters: this.squad.map((character) => character.snapshot()),
      ball: this.ball.snapshot(),
      owner: this.possession.ownerId,
      score: this.score,
      celebrating: this.celebrating,
      kickOffs: this.kickOffs,
    };
  }

  dispose(): void {
    this.world.dispose();
  }

  /** Puts everybody back in their own half and the ball in the centre. */
  private kickOff(): void {
    const occupied: Vec3[] = [];
    for (const character of this.squad) {
      const place = this.placeAtKickOff(character, occupied);
      occupied.push(place.position);
      character.startAt(place, this.ball.body);
    }
    this.resetBall();
    this.kickOffs++;
  }

  private updateScore(): void {
    if (this.celebrating) {
      this.celebrationLeft -= this.dt;
      if (this.celebrationLeft <= 0) this.kickOff();
      return;
    }
    const scorer = this.goals.detect(this.ball.body.position());
    if (!scorer) return;
    this.goalsOf[scorer]++;
    this.celebrating = scorer;
    this.celebrationLeft = CELEBRATION_TIME;
  }
}

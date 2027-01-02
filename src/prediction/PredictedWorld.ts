import type { GameConfig } from '../config/GameConfig';
import { distance, horizontal, sub, type Vec3 } from '../shared/math';
import { BallFlight } from '../simulation/ball/BallFlight';
import { createFootballCharacter, type CharacterSpawn } from '../simulation/character/createFootballCharacter';
import type { FootballCharacter } from '../simulation/character/FootballCharacter';
import type { Field } from '../simulation/createField';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import { Boards } from '../simulation/pitch/Boards';
import type { SkeletonDefinition } from '../simulation/ragdoll/SkeletonDefinition';
import type { BallSnapshot } from '../simulation/SimulationSnapshot';
import { keepAbove, type BallState } from './BallState';
import { OtherBody, type Runner } from './OtherBody';

/** Extra metres before a body that is solid already is let go. */
const RANGE_MARGIN = 1;

/** A small copy of the match in the browser: the own player, the ball and whoever is close by. */
export class PredictedWorld {
  private character: FootballCharacter | null = null;
  private readonly others = new Map<string, OtherBody>();
  /** Where everybody else should be after the last step, also those who are too far away to have a body. */
  private runners: readonly Runner[] = [];
  private readonly flight: BallFlight;
  private readonly boards: Boards;

  constructor(
    private readonly field: Field,
    private readonly config: GameConfig,
    private readonly skeleton: SkeletonDefinition,
    private readonly bodyRange: number,
  ) {
    this.flight = new BallFlight(config.ball, config.physics.gravity, this.dt);
    this.boards = new Boards(config.pitch, config.ball);
  }

  get dt(): number {
    return 1 / this.config.physics.tickRate;
  }

  get player(): FootballCharacter | null {
    return this.character;
  }

  get ballRadius(): number {
    return this.config.ball.radius;
  }

  get ball(): BallSnapshot {
    return this.field.ball.snapshot();
  }

  enter(spawn: CharacterSpawn, velocity: Vec3): void {
    this.leave();
    this.character = createFootballCharacter(this.field.world, this.config, spawn);
    this.character.setPace(velocity);
  }

  leave(): void {
    this.character?.leave(this.field.ball.body);
    this.character = null;
  }

  /** `others`: where everybody else should be after the step. */
  step(command: PlayerCommand, others: readonly Runner[]): void {
    const { world, ball } = this.field;
    this.runners = others;
    this.moveOthers(others);
    this.character?.update(command, ball.body, this.dt);
    ball.applyEnvironment(this.dt);
    world.step(this.dt);
  }

  /** Somebody else who stands closer to the ball than that. */
  otherWithin(reach: number): Runner | null {
    const { position } = this.ball;
    return this.runners.find(({ parts }) => distance(position, horizontal(parts[0]!.position)) < reach) ?? null;
  }

  /** A ball that nobody touches, now and after each of so many ticks. */
  letRoll(ball: BallState, ticks: number): readonly BallState[] {
    return this.flight.follow(ball, ticks).map((motion) => ({ ...this.boards.reflect(motion), spin: ball.spin }));
  }

  /** The same ball, but neither in the ground nor in the boards. */
  keepInside(ball: BallState): BallState {
    return this.boards.reflect(keepAbove(ball, this.ballRadius));
  }

  shiftBall(offset: Vec3): void {
    this.field.ball.body.shift(offset);
  }

  /** The player has met the ball on the server and carries on from there. */
  takeOverBall(): void {
    this.character?.takeOverBall(this.field.ball.body);
  }

  placeBall(position: Vec3, velocity: Vec3, spin: Vec3): void {
    const { body } = this.field.ball;
    body.shift(sub(position, body.position()));
    body.setVelocity(velocity, spin);
  }

  dispose(): void {
    this.field.world.dispose();
  }

  private moveOthers(others: readonly Runner[]): void {
    const near = others.filter(({ id, parts }) => this.isNear(parts[0]!.position, this.others.has(id)));
    for (const [id, body] of this.others) {
      if (near.some((other) => other.id === id)) continue;
      body.dispose();
      this.others.delete(id);
    }
    for (const other of near) {
      const body = this.others.get(other.id);
      if (body) body.follow(other);
      else this.others.set(other.id, this.embody(other));
    }
  }

  private embody(other: Runner): OtherBody {
    return new OtherBody(this.field.world, this.skeleton, other, this.field.ball.body, this.dt);
  }

  private isNear(position: Vec3, isSolid: boolean): boolean {
    if (!this.character) return false;
    const range = this.bodyRange + (isSolid ? RANGE_MARGIN : 0);
    return distance(position, this.character.ragdoll.part('pelvis').position()) < range;
  }
}

import type { GameConfig } from '../config/GameConfig';
import { distance, sub, type Vec3 } from '../shared/math';
import { createFootballCharacter, type CharacterSpawn } from '../simulation/character/createFootballCharacter';
import type { FootballCharacter } from '../simulation/character/FootballCharacter';
import type { Field } from '../simulation/createField';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { SkeletonDefinition } from '../simulation/ragdoll/SkeletonDefinition';
import type { BallSnapshot, CharacterSnapshot } from '../simulation/SimulationSnapshot';
import { OtherBody } from './OtherBody';

/** Extra metres before a body that is solid already is let go. */
const RANGE_MARGIN = 1;

/** A small copy of the match in the browser: the own player, the ball and whoever is close by. */
export class PredictedWorld {
  private character: FootballCharacter | null = null;
  private readonly others = new Map<string, OtherBody>();

  constructor(
    private readonly field: Field,
    private readonly config: GameConfig,
    private readonly skeleton: SkeletonDefinition,
    private readonly bodyRange: number,
  ) {}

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

  enter(spawn: CharacterSpawn): void {
    this.leave();
    this.character = createFootballCharacter(this.field.world, this.config, spawn);
  }

  leave(): void {
    this.character?.leave(this.field.ball.body);
    this.character = null;
  }

  step(command: PlayerCommand, others: readonly CharacterSnapshot[]): void {
    const { world, ball } = this.field;
    this.moveOthers(others);
    this.character?.update(command, ball.body, this.dt);
    ball.applyEnvironment(this.dt);
    world.step(this.dt);
  }

  /** The ball keeps its place at the feet when it belongs to the player. */
  shiftPlayer(offset: Vec3, withBall: boolean): void {
    this.character?.shift(offset);
    if (withBall) this.field.ball.body.shift(offset);
  }

  placeBall(position: Vec3, velocity: Vec3, spin: Vec3): void {
    const { body } = this.field.ball;
    body.shift(sub(position, body.position()));
    body.setVelocity(velocity, spin);
  }

  dispose(): void {
    this.field.world.dispose();
  }

  private moveOthers(others: readonly CharacterSnapshot[]): void {
    const near = others.filter(({ id, parts }) => this.isNear(parts[0]!.position, this.others.has(id)));
    for (const [id, body] of this.others) {
      if (near.some((other) => other.id === id)) continue;
      body.dispose();
      this.others.delete(id);
    }
    for (const { id, parts } of near) {
      const body = this.others.get(id);
      if (body) body.follow(parts, this.dt);
      else this.others.set(id, new OtherBody(this.field.world, this.skeleton, parts));
    }
  }

  private isNear(position: Vec3, isSolid: boolean): boolean {
    if (!this.character) return false;
    const range = this.bodyRange + (isSolid ? RANGE_MARGIN : 0);
    return distance(position, this.character.ragdoll.part('pelvis').position()) < range;
  }
}

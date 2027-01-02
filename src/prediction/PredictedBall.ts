import { add, type Vec3 } from '../shared/math';
import { after, changeBy, differenceBetween, sizeOf, type BallState } from './BallState';
import { GlidingPlace } from './GlidingPlace';
import { History } from './History';
import type { PredictedWorld } from './PredictedWorld';

/** Seconds that a difference in speed lasts when it is weighed against one in place. */
const WEIGHING_TIME = 0.1;
/** Metres. Whatever has changed the way of the ball by less is not worth keeping. */
const MIN_EVENT = 0.1;

/**
 * The ball of this moment in the small world. What is known about it is always older: if it was different then,
 * everything that it has done since is corrected as well, and the picture glides over.
 */
export class PredictedBall {
  readonly picture: GlidingPlace;
  private readonly history = new History<BallState>();
  /** The last command that was carried out here. */
  private sequence = 0;

  constructor(
    glideTime: number,
    private readonly world: PredictedWorld,
  ) {
    this.picture = new GlidingPlace(glideTime, world.ballRadius);
  }

  /** The next ball has nothing to do with the last one. */
  reset(): void {
    this.picture.reset();
    this.history.clear();
  }

  /** Remembers the ball after the step for command `sequence`. */
  advance(sequence: number, dt: number): void {
    const { ball } = this.world;
    this.sequence = sequence;
    this.history.add(sequence, ball);
    this.picture.advance(ball.position, dt);
  }

  /** The ball after a command, or `null` if there was none. */
  stateAfter(sequence: number): BallState | null {
    return this.history.recall(sequence);
  }

  /** Moves the ball as if it had always been there. The picture does not know about it. */
  shift(way: Vec3): void {
    this.history.rewrite((ball) => ({ ...ball, position: add(ball.position, way) }));
    this.world.shiftBall(way);
  }

  /** The ball was different after command `sequence`, and has been since then. What has happened to it stays. */
  change(sequence: number, difference: BallState): void {
    const { world } = this;
    const changed = (ball: BallState, at: number): BallState =>
      world.keepInside(changeBy(ball, after(difference, (at - sequence) * world.dt)));
    this.history.rewrite((ball, at) => (at < sequence ? ball : changed(ball, at)));
    this.place(changed(world.ball, this.sequence));
  }

  /** The ball was put there, after command `sequence` if that is known. So the picture cannot glide from anywhere. */
  startFrom(ball: BallState, sequence: number | null): void {
    const start = sequence ?? this.sequence;
    this.goThrough(start, this.pathSince(start, ball));
    this.picture.reset();
  }

  /**
   * The ball was like this after command `sequence`. Something has happened to it here since then if it is further from
   * where it would have got by itself than it has been wrong all the time. That is kept, unless it was impossible.
   */
  agreeWith(sequence: number, ball: BallState, couldBeTouched: boolean): void {
    const difference = differenceBetween(this.stateAfter(sequence) ?? ball, ball);
    const path = this.pathSince(sequence, ball);
    const event = sizeOf(differenceBetween(this.world.ball, path.at(-1)!), WEIGHING_TIME);
    const mistake = sizeOf(after(difference, (this.sequence - sequence) * this.world.dt), WEIGHING_TIME);
    if (couldBeTouched && event >= mistake + MIN_EVENT) this.change(sequence, difference);
    else this.goThrough(sequence, path);
  }

  /** The ball after each command since that one if nobody touches it. */
  private pathSince(sequence: number, ball: BallState): readonly BallState[] {
    return this.world.letRoll(ball, this.sequence - sequence);
  }

  /** The ball has come along this path since command `sequence`. */
  private goThrough(sequence: number, path: readonly BallState[]): void {
    this.history.rewrite((ball, at) => path[at - sequence] ?? ball);
    this.place(path.at(-1)!);
  }

  /** A ball that has met something flies another way at once. So does its picture, which only makes up for the place. */
  private place(target: BallState): void {
    const { position } = differenceBetween(this.world.ball, target);
    this.world.placeBall(target.position, target.velocity, target.spin);
    this.picture.compensate(position);
  }
}

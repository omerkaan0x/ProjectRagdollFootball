import { ZERO, add, scale, sub, type Vec3 } from '../shared/math';

/**
 * How far the ball on the screen is from the predicted one. It only changes the picture: the feet always play the
 * predicted ball.
 */
export class BallGlide {
  private offset: Vec3 = ZERO;

  /** `time`: seconds in which the picture catches up. */
  constructor(private readonly time: number) {}

  reset(): void {
    this.offset = ZERO;
  }

  /** The place at which the ball is shown. */
  shown(position: Vec3): Vec3 {
    return add(position, this.offset);
  }

  /** The predicted ball has been moved. The picture stays where it is for now. */
  compensate(move: Vec3): void {
    this.offset = sub(this.offset, move);
  }

  /** Lets the picture fall behind a ball that has moved on. */
  fallBehind(move: Vec3, pace: number): void {
    this.offset = sub(this.offset, scale(move, 1 - pace));
  }

  catchUp(dt: number): void {
    this.offset = scale(this.offset, Math.exp(-dt / this.time));
  }
}

import { ZERO, add, scale, sub, vec3, type Vec3 } from '../shared/math';

/** A spring like this has a quarter of its way left after so many of its own time units. */
const SETTLING = 2.7;

/**
 * How far the ball on the screen is from the predicted one. It only changes the picture: the feet always play the
 * predicted ball. When that is corrected, the picture keeps its place as well as its speed and then swings over to the
 * right way like a damped spring, because a ball that changes its speed from one frame to the next looks stuck.
 */
export class BallGlide {
  private offset: Vec3 = ZERO;
  /** m/s by which the picture moves differently. */
  private speed: Vec3 = ZERO;

  constructor(
    /** Seconds after which about a quarter of a difference is left. */
    private readonly time: number,
    /** Height of a ball that lies on the grass. */
    private readonly ground = 0,
  ) {}

  reset(): void {
    this.offset = this.speed = ZERO;
  }

  /** The place at which the ball is shown. Never below the grass. */
  shown(position: Vec3): Vec3 {
    const { x, y, z } = add(position, this.offset);
    return vec3(x, Math.max(y, Math.min(position.y, this.ground)), z);
  }

  /** The predicted ball has been moved and flies differently. The picture goes on as before for now. */
  compensate(move: Vec3, velocityChange: Vec3): void {
    this.offset = sub(this.offset, move);
    this.speed = sub(this.speed, velocityChange);
  }

  /** Lets the picture fall behind a ball that flies with `velocity`. */
  fallBehind(velocity: Vec3, pace: number, dt: number): void {
    this.speed = scale(velocity, pace - 1);
    this.offset = add(this.offset, scale(this.speed, dt));
  }

  /** A spring that is damped just enough not to swing back and forth. */
  catchUp(dt: number): void {
    const rate = SETTLING / this.time;
    const push = scale(add(this.speed, scale(this.offset, rate)), dt);
    const left = Math.exp(-rate * dt);
    this.speed = scale(sub(this.speed, scale(push, rate)), left);
    this.offset = scale(add(this.offset, push), left);
  }
}

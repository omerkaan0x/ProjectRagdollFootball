import { ZERO, add, scale, sub, type Vec3 } from '../shared/math';

/** A spring like this has a quarter of its way left after so many of its own time units. */
const SETTLING = 2.7;

/**
 * How far something on the screen is from where it belongs. It only changes the picture, never the physics. When the
 * right place changes, the picture keeps its place as well as its speed and then swings over like a damped spring,
 * because anything that changes its speed from one frame to the next looks stuck.
 */
export class Glide {
  private distance: Vec3 = ZERO;
  /** m/s by which the picture moves differently. */
  private speed: Vec3 = ZERO;

  constructor(
    /** Seconds after which about a quarter of a difference is left. */
    private readonly time: number,
  ) {}

  get offset(): Vec3 {
    return this.distance;
  }

  get velocity(): Vec3 {
    return this.speed;
  }

  reset(): void {
    this.distance = this.speed = ZERO;
  }

  /** The right place has moved and has another speed. The picture goes on as before for now. */
  compensate(move: Vec3, velocityChange: Vec3): void {
    this.distance = sub(this.distance, move);
    this.speed = sub(this.speed, velocityChange);
  }

  /** A spring that is damped just enough not to swing back and forth. */
  catchUp(dt: number): void {
    const rate = SETTLING / this.time;
    const push = scale(add(this.speed, scale(this.distance, rate)), dt);
    const left = Math.exp(-rate * dt);
    this.speed = scale(sub(this.speed, scale(push, rate)), left);
    this.distance = scale(add(this.distance, push), left);
  }
}

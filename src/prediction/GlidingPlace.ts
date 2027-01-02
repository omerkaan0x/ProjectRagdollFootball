import { ZERO, add, lerpVec, scale, sub, vec3, type Vec3 } from '../shared/math';
import { Glide } from './Glide';
import type { Motion } from './Motion';

/**
 * Where something is shown: at its right place, or on the way there. When the right place is corrected, the picture
 * does not jump but glides over. It has to be told about every tick, because the screen shows moments in between.
 */
export class GlidingPlace {
  private readonly glide: Glide;
  /** The picture one tick ago and now, or `null` before the first one. */
  private before: Vec3 | null = null;
  private now: Vec3 | null = null;
  /** Seconds between the two. */
  private tickTime = 1;
  /** m/s with which the right place is being moved on top of its own speed. */
  private push: Vec3 = ZERO;

  constructor(
    glideTime: number,
    /** Nothing is shown below this height, unless it really is there. */
    private readonly ground = 0,
  ) {
    this.glide = new Glide(glideTime);
  }

  /** The next picture has nothing to do with the last one. */
  reset(): void {
    this.glide.reset();
    this.before = this.now = null;
    this.push = ZERO;
  }

  /** The right place has been moved at once and has another speed. The picture goes on as before for now. */
  compensate(move: Vec3, velocityChange: Vec3 = ZERO): void {
    this.glide.compensate(move, velocityChange);
  }

  /** The right place is being moved with this speed, until something else is said. The picture soon keeps up with it. */
  carry(push: Vec3): void {
    this.glide.compensate(ZERO, sub(push, this.push));
    this.push = push;
  }

  /** `right`: where it should be after this tick. */
  advance(right: Vec3, dt: number): void {
    this.glide.catchUp(dt);
    const { x, y, z } = add(right, this.glide.offset);
    const place = vec3(x, Math.max(y, Math.min(right.y, this.ground)), z);
    this.before = this.now ?? place;
    this.now = place;
    this.tickTime = dt;
  }

  /** The picture after the last tick. */
  get motion(): Motion | null {
    if (!this.before || !this.now) return null;
    return { position: this.now, velocity: scale(sub(this.now, this.before), 1 / this.tickTime) };
  }

  /** The place on the screen, if there is one yet. `alpha` is the share of the next tick that has passed. */
  at(alpha: number): Vec3 | null {
    return this.before && this.now && lerpVec(this.before, this.now, alpha);
  }
}

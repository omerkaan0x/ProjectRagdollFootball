import type { BallTuning } from '../../config/PitchTuning';
import { add, horizontal, length, scale, sub, vec3, type Vec3 } from '../../shared/math';
import { BallRoll } from './BallRoll';

/** m/s of falling below which the ball stays on the grass instead of bouncing again. */
const MIN_BOUNCE_SPEED = 0.6;
/** A solid ball that starts to roll without spin loses 2/7 of its speed. */
const SKID_LOSS = 2 / 7;
const AIMING_ROUNDS = 4;

/** Where a ball is and how it moves. */
export interface BallMotion {
  readonly position: Vec3;
  readonly velocity: Vec3;
}

/** Foretells the path of a ball that nobody touches: through the air, bouncing and rolling. */
export class BallFlight {
  private readonly rolling: BallRoll;

  constructor(
    private readonly tuning: BallTuning,
    private readonly gravity: number,
    private readonly dt: number,
  ) {
    this.rolling = new BallRoll(tuning);
  }

  /** One place per tick, starting with where the ball is now. */
  path(position: Vec3, velocity: Vec3, seconds: number): readonly Vec3[] {
    return this.follow({ position, velocity }, Math.ceil(seconds / this.dt)).map((ball) => ball.position);
  }

  /** The ball now and after each of so many ticks. */
  follow(ball: BallMotion, ticks: number): readonly BallMotion[] {
    const motions = [ball];
    for (let tick = 0; tick < ticks; tick++) motions.push(this.advance(motions[tick]!));
    return motions;
  }

  /** The velocity with which a ball comes past `target` after some seconds. */
  throwAt(from: Vec3, target: Vec3, seconds: number): Vec3 {
    let velocity = add(scale(sub(target, from), 1 / seconds), vec3(0, (this.gravity * seconds) / 2, 0));
    // The air slows the ball down a little, so aim again until it fits.
    for (let i = 0; i < AIMING_ROUNDS; i++) {
      velocity = add(velocity, scale(sub(target, this.path(from, velocity, seconds).at(-1)!), 1 / seconds));
    }
    return velocity;
  }

  private advance({ position, velocity }: BallMotion): BallMotion {
    const speed = this.isRolling(position, velocity) ? this.roll(velocity) : this.fall(velocity);
    const { x, y, z } = add(position, scale(speed, this.dt));
    const { radius } = this.tuning;
    return y < radius ? { position: vec3(x, radius, z), velocity: this.bounce(speed) } : { position: vec3(x, y, z), velocity: speed };
  }

  private isRolling({ y }: Vec3, velocity: Vec3): boolean {
    return y < this.tuning.radius + 0.01 && Math.abs(velocity.y) < MIN_BOUNCE_SPEED;
  }

  private fall(velocity: Vec3): Vec3 {
    const kept = 1 - this.tuning.linearDamping * this.dt;
    return scale(vec3(velocity.x, velocity.y - this.gravity * this.dt, velocity.z), kept);
  }

  private roll(velocity: Vec3): Vec3 {
    const planar = horizontal(velocity);
    const speed = length(planar);
    if (speed === 0) return planar;
    return scale(planar, Math.max(0, 1 - (this.rolling.deceleration(speed) * this.dt) / speed));
  }

  private bounce(velocity: Vec3): Vec3 {
    const { restitution, friction } = this.tuning;
    const impact = -velocity.y;
    if (impact < MIN_BOUNCE_SPEED) return horizontal(velocity);
    const speed = length(horizontal(velocity));
    const loss = Math.min(friction * (1 + restitution) * impact, speed * SKID_LOSS);
    const kept = speed === 0 ? 1 : 1 - loss / speed;
    return vec3(velocity.x * kept, impact * restitution, velocity.z * kept);
  }
}

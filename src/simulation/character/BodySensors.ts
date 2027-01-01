import {
  UNIT_Y,
  ZERO,
  add,
  clamp,
  dampFactor,
  dot,
  horizontal,
  length,
  lerpVec,
  normalize,
  rotate,
  scale,
  sub,
  type Transform,
  type Vec3,
} from '../../shared/math';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import type { LegMeasurements } from '../ragdoll/SkeletonDefinition';
import type { Blow } from './BalanceMonitor';
import type { RunUp } from './RunUp';

const VELOCITY_SMOOTHING = 18;
const ACCELERATION_SMOOTHING = 8;
const GROUND_TOLERANCE = 0.1;
/** The heavy middle of the body. Arms, legs and head jerk around too much to tell how hard a hit was. */
const TORSO = ['pelvis', 'spine', 'chest'] as const;
/** Ticks over which a hit is measured. A crash between two bodies takes about this long. */
const IMPACT_TICKS = 6;

/** Reads the state of the body once per tick, so that all controllers see the same values. */
export class BodySensors {
  pelvis: Transform;
  /** Smoothed velocity of the pelvis. */
  velocity: Vec3 = ZERO;
  acceleration: Vec3 = ZERO;
  /** m/s of the pelvis, not smoothed. Positive is up. */
  verticalSpeed = 0;
  chestUp: Vec3 = UNIT_Y;
  /**
   * What others and obstacles have done to the velocity of the torso during the last moments. Without the
   * vertical part, which comes from steps, jumps and landings.
   */
  blow: Blow = { impact: ZERO, velocityBefore: ZERO, runUp: 0 };
  /** Seconds since a foot was last near the ground. */
  airTime = 0;

  /** Newest last. */
  private readonly torsoVelocities: Vec3[];

  constructor(
    private readonly ragdoll: Ragdoll,
    private readonly leg: LegMeasurements,
    /** Height of the pelvis of somebody who stands. */
    readonly standingHeight: number,
    private readonly runUp: RunUp,
  ) {
    this.pelvis = this.readPelvis();
    this.torsoVelocities = [this.readTorsoVelocity()];
  }

  /** `course` is the velocity that the player has been trying to reach. */
  update(course: Vec3, dt: number): void {
    this.pelvis = this.readPelvis();
    const pelvisVelocity = this.ragdoll.part('pelvis').linearVelocity();
    this.verticalSpeed = pelvisVelocity.y;
    const velocity = lerpVec(this.velocity, pelvisVelocity, dampFactor(VELOCITY_SMOOTHING, dt));
    const acceleration = horizontal(scale(sub(velocity, this.velocity), 1 / dt));
    this.acceleration = lerpVec(this.acceleration, acceleration, dampFactor(ACCELERATION_SMOOTHING, dt));
    this.velocity = velocity;
    this.chestUp = rotate(this.ragdoll.part('chest').rotation(), UNIT_Y);

    this.runUp.update(length(horizontal(velocity)), dt);
    this.blow = this.measureBlow(course);

    const lowestAnkle = Math.min(this.ragdoll.part('footL').position().y, this.ragdoll.part('footR').position().y);
    this.airTime = lowestAnkle < this.leg.ankleHeight + GROUND_TOLERANCE ? 0 : this.airTime + dt;
  }

  private readPelvis(): Transform {
    const pelvis = this.ragdoll.part('pelvis');
    return { position: pelvis.position(), rotation: pelvis.rotation() };
  }

  private measureBlow(course: Vec3): Blow {
    const velocity = this.readTorsoVelocity();
    this.torsoVelocities.push(velocity);
    if (this.torsoVelocities.length > IMPACT_TICKS + 1) this.torsoVelocities.shift();
    const before = this.torsoVelocities[0]!;
    const change = sub(velocity, before);
    // Players speed up, turn and stop themselves: whatever brings them closer to their course is no blow.
    const missing = sub(course, before);
    const wanted = clamp(dot(change, normalize(missing)), 0, length(missing));
    return { impact: sub(change, scale(normalize(missing), wanted)), velocityBefore: before, runUp: this.runUp.share };
  }

  private readTorsoVelocity(): Vec3 {
    const parts = TORSO.map((name) => this.ragdoll.part(name));
    const momentum = parts.reduce((sum, part) => add(sum, scale(part.linearVelocity(), part.mass)), ZERO);
    return horizontal(scale(momentum, 1 / parts.reduce((sum, { mass }) => sum + mass, 0)));
  }
}

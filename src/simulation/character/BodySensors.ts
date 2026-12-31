import {
  UNIT_Y,
  ZERO,
  dampFactor,
  horizontal,
  length,
  lerpVec,
  rotate,
  scale,
  sub,
  type Transform,
  type Vec3,
} from '../../shared/math';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import type { LegMeasurements } from '../ragdoll/SkeletonDefinition';

const VELOCITY_SMOOTHING = 18;
const ACCELERATION_SMOOTHING = 8;
const GROUND_TOLERANCE = 0.1;

/** Reads the state of the body once per tick, so that all controllers see the same values. */
export class BodySensors {
  pelvis: Transform;
  /** Smoothed velocity of the pelvis. */
  velocity: Vec3 = ZERO;
  acceleration: Vec3 = ZERO;
  chestUp: Vec3 = UNIT_Y;
  /** Largest speed change of the torso or head during the last tick, in m/s. */
  impact = 0;
  /** The same without the vertical part, for moves that push off or land on purpose. */
  sidewaysImpact = 0;
  /** Seconds since a foot was last near the ground. */
  airTime = 0;

  private previousVelocities: readonly Vec3[];

  constructor(
    private readonly ragdoll: Ragdoll,
    private readonly leg: LegMeasurements,
  ) {
    this.pelvis = this.readPelvis();
    this.previousVelocities = this.readImpactVelocities();
  }

  update(dt: number): void {
    this.pelvis = this.readPelvis();
    const velocity = lerpVec(
      this.velocity,
      this.ragdoll.part('pelvis').linearVelocity(),
      dampFactor(VELOCITY_SMOOTHING, dt),
    );
    const acceleration = horizontal(scale(sub(velocity, this.velocity), 1 / dt));
    this.acceleration = lerpVec(this.acceleration, acceleration, dampFactor(ACCELERATION_SMOOTHING, dt));
    this.velocity = velocity;
    this.chestUp = rotate(this.ragdoll.part('chest').rotation(), UNIT_Y);

    const velocities = this.readImpactVelocities();
    const changes = velocities.map((v, index) => sub(v, this.previousVelocities[index]!));
    this.impact = Math.max(...changes.map(length));
    this.sidewaysImpact = Math.max(...changes.map((change) => length(horizontal(change))));
    this.previousVelocities = velocities;

    const lowestAnkle = Math.min(this.ragdoll.part('footL').position().y, this.ragdoll.part('footR').position().y);
    this.airTime = lowestAnkle < this.leg.ankleHeight + GROUND_TOLERANCE ? 0 : this.airTime + dt;
  }

  private readPelvis(): Transform {
    const pelvis = this.ragdoll.part('pelvis');
    return { position: pelvis.position(), rotation: pelvis.rotation() };
  }

  private readImpactVelocities(): readonly Vec3[] {
    return (['pelvis', 'chest', 'head'] as const).map((name) => this.ragdoll.part(name).linearVelocity());
  }
}

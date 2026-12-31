import type { BallTuning } from '../../config/PitchTuning';
import { IDENTITY, cross, horizontal, length, normalize, scale, vec3, type Vec3 } from '../../shared/math';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { RigidBody } from '../physics/RigidBody';
import type { BallSnapshot } from '../SimulationSnapshot';

/** The ball, including the grass that slows it and the curve that spin causes in flight (Magnus effect). */
export class Football {
  readonly body: RigidBody;

  constructor(
    world: PhysicsWorld,
    private readonly tuning: BallTuning,
  ) {
    this.body = world.createBall({ ...tuning, position: vec3(0, tuning.radius, 0) });
  }

  snapshot(): BallSnapshot {
    const { body } = this;
    return {
      position: body.position(),
      rotation: body.rotation(),
      velocity: body.linearVelocity(),
      spin: body.angularVelocity(),
    };
  }

  applyEnvironment(dt: number): void {
    const isRolling = this.body.position().y < this.tuning.radius * 1.3;
    this.body.addForce(isRolling ? this.grassDrag(dt) : this.magnusForce());
  }

  placeAt(position: Vec3): void {
    this.body.teleport({ position: vec3(position.x, this.tuning.radius, position.z), rotation: IDENTITY });
  }

  /** Never stronger than what stops the ball within the tick. */
  private grassDrag(dt: number): Vec3 {
    const velocity = horizontal(this.body.linearVelocity());
    const deceleration = Math.min(this.tuning.grassDrag, length(velocity) / dt);
    return scale(normalize(velocity), -deceleration * this.body.mass);
  }

  private magnusForce(): Vec3 {
    return scale(cross(this.body.angularVelocity(), this.body.linearVelocity()), this.tuning.magnus);
  }
}

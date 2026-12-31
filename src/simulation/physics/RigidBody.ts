import type { Quat, Transform, Vec3 } from '../../shared/math';

export interface RigidBody {
  readonly mass: number;
  position(): Vec3;
  rotation(): Quat;
  linearVelocity(): Vec3;
  angularVelocity(): Vec3;
  setVelocity(linear: Vec3, angular: Vec3): void;
  /** Applied at the centre of mass during the next step. */
  addForce(force: Vec3): void;
  addImpulse(impulse: Vec3): void;
  setFriction(friction: number): void;
  /** While resisting, `other` still collides with this body but can no longer push it. */
  resist(other: RigidBody, isResisting: boolean): void;
  /** Moves the body and keeps its velocity. */
  shift(offset: Vec3): void;
  /** Moves the body and clears its velocity. */
  teleport(transform: Transform): void;
}

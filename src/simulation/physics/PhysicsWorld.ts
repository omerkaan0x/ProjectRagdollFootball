import type { Transform, Vec3 } from '../../shared/math';
import type { SkeletonDefinition } from '../ragdoll/SkeletonDefinition';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import type { RigidBody } from './RigidBody';
import type { Shape } from './Shape';

export interface SurfaceMaterial {
  readonly friction: number;
  readonly restitution: number;
}

export interface StaticBodyDescription extends Transform, SurfaceMaterial {
  readonly shape: Shape;
}

export interface BallDescription extends SurfaceMaterial {
  readonly radius: number;
  readonly mass: number;
  readonly position: Vec3;
  readonly linearDamping: number;
  readonly angularDamping: number;
}

/** Everything the game needs from a physics engine. Jolt is one implementation. */
export interface PhysicsWorld {
  createStaticBody(description: StaticBodyDescription): void;
  createBall(description: BallDescription): RigidBody;
  createRagdoll(skeleton: SkeletonDefinition, spawn: Transform): Ragdoll;
  step(dt: number): void;
  dispose(): void;
}

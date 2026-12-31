import { conjugate, distance, multiply, scale, sub, vec3, type Quat, type Transform, type Vec3 } from '../shared/math';
import type { PhysicsWorld } from '../simulation/physics/PhysicsWorld';
import type { Ragdoll } from '../simulation/ragdoll/Ragdoll';
import { PART_NAMES, type SkeletonDefinition } from '../simulation/ragdoll/SkeletonDefinition';

/** Metres. Beyond this the body is placed anew instead of being moved. */
const MAX_STEP = 0.6;

/** The body of another player in the prediction: follows the picture and can be bumped into. */
export class OtherBody {
  private readonly ragdoll: Ragdoll;

  constructor(world: PhysicsWorld, skeleton: SkeletonDefinition, parts: readonly Transform[]) {
    this.ragdoll = world.createRagdoll(skeleton, parts[0]!);
    this.ragdoll.setMuscleStrength(0);
    this.place(parts);
  }

  /** Moves by speed and not by force of will: a collision still pushes both sides, as on the server. */
  follow(parts: readonly Transform[], dt: number): void {
    if (distance(parts[0]!.position, this.ragdoll.part('pelvis').position()) > MAX_STEP) {
      this.place(parts);
      return;
    }
    PART_NAMES.forEach((name, index) => {
      const body = this.ragdoll.part(name);
      const { position, rotation } = parts[index]!;
      body.setVelocity(scale(sub(position, body.position()), 1 / dt), spinTo(body.rotation(), rotation, dt));
    });
  }

  dispose(): void {
    this.ragdoll.dispose();
  }

  private place(parts: readonly Transform[]): void {
    PART_NAMES.forEach((name, index) => this.ragdoll.part(name).teleport(parts[index]!));
  }
}

/** The angular velocity that turns `from` into `to` within one tick. */
const spinTo = (from: Quat, to: Quat, dt: number): Vec3 => {
  const { x, y, z, w } = multiply(to, conjugate(from));
  return scale(vec3(x, y, z), ((w < 0 ? -2 : 2) / dt));
};

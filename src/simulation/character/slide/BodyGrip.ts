import type { Ragdoll } from '../../ragdoll/Ragdoll';
import { PART_NAMES, type SkeletonDefinition } from '../../ragdoll/SkeletonDefinition';

/** Lets the whole body glide over the grass. With normal grip a boot digs in and the player topples over it. */
export class BodyGrip {
  constructor(
    private readonly ragdoll: Ragdoll,
    private readonly skeleton: SkeletonDefinition,
  ) {}

  /** `share` of the normal friction: 0 = ice, 1 = normal. */
  set(share: number): void {
    PART_NAMES.forEach((name) => this.ragdoll.part(name).setFriction(this.skeleton.parts[name].friction * share));
  }
}

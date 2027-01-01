import type { Ragdoll } from '../../ragdoll/Ragdoll';
import { footOf, type Side } from '../../ragdoll/SkeletonDefinition';

/**
 * Lets the boot that goes for the ball glide over the grass. With normal grip, a toe that touches the ground during the
 * swing digs in and blocks the whole leg.
 */
export class BootGrip {
  private gliding: Side | null = null;

  constructor(
    private readonly ragdoll: Ragdoll,
    private readonly normalFriction: number,
  ) {}

  /** `null` gives both boots their normal grip back. */
  glide(side: Side | null): void {
    if (side === this.gliding) return;
    if (this.gliding) this.setFriction(this.gliding, this.normalFriction);
    if (side) this.setFriction(side, 0);
    this.gliding = side;
  }

  private setFriction(side: Side, friction: number): void {
    this.ragdoll.part(footOf(side)).setFriction(friction);
  }
}

import type { RigidBody } from '../../physics/RigidBody';
import type { Ragdoll } from '../../ragdoll/Ragdoll';

/**
 * While a player dribbles or lobs, only a deliberate touch moves the ball. Without this, the leg would follow
 * through after every touch and knock the ball away.
 */
export class LegGuard {
  private isActive = false;

  constructor(private readonly ragdoll: Ragdoll) {}

  protect(ball: RigidBody, isActive: boolean): void {
    if (isActive === this.isActive) return;
    this.isActive = isActive;
    for (const name of ['footL', 'footR', 'lowerLegL', 'lowerLegR'] as const) {
      ball.resist(this.ragdoll.part(name), isActive);
    }
  }
}

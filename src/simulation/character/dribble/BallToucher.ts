import type { DribbleTuning } from '../../../config/DribbleTuning';
import { add, clamp, clampLength, conjugate, distance, horizontal, rotate, sub, vec3, type Vec3 } from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import type { BootShape } from '../../ragdoll/SkeletonDefinition';

/** Lets a boot steer the ball, but only while it really touches it. */
export class BallToucher {
  constructor(
    private readonly tuning: DribbleTuning,
    private readonly boot: BootShape,
    private readonly ballRadius: number,
  ) {}

  isTouching(foot: RigidBody, ball: RigidBody): boolean {
    return this.gap(foot, ball) < this.tuning.contactGap;
  }

  /** Changes the ball's velocity towards the wanted one and lets it roll without skidding. */
  touch(ball: RigidBody, wanted: Vec3): void {
    const current = horizontal(ball.linearVelocity());
    const velocity = add(current, clampLength(sub(wanted, current), this.tuning.maxSpeedChange));
    ball.setVelocity(velocity, vec3(velocity.z / this.ballRadius, 0, -velocity.x / this.ballRadius));
  }

  /** Distance between the surfaces of the boot and the ball. */
  private gap(foot: RigidBody, ball: RigidBody): number {
    const { halfExtents, offset } = this.boot;
    const centre = sub(rotate(conjugate(foot.rotation()), sub(ball.position(), foot.position())), offset);
    const nearest = vec3(
      clamp(centre.x, -halfExtents.x, halfExtents.x),
      clamp(centre.y, -halfExtents.y, halfExtents.y),
      clamp(centre.z, -halfExtents.z, halfExtents.z),
    );
    return distance(centre, nearest) - this.ballRadius;
  }
}

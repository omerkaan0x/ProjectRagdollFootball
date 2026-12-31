import { degrees, multiply, rotationX, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import { SIDES, type Side } from '../../../ragdoll/SkeletonDefinition';
import { blendFoot } from '../blendFoot';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** Distance between the ankle and the ball centre at which a passing foot stays clear of the ball. */
const CLEARANCE = 0.46;
/** Faster feet overshoot more. Metres per m/s. */
const CLEARANCE_PER_SPEED = 0.02;
const CLEARANCE_WIDTH = 0.24;

/** Sends one foot to the ball and shortens the steps of the other one, so that it does not hit the ball. */
export class DribbleLayer implements MotionLayer {
  apply(frame: MotionFrame, { touch, ball, velocity }: MotionContext): void {
    if (ball) {
      const clearance = CLEARANCE + CLEARANCE_PER_SPEED * Math.max(0, velocity.z);
      SIDES.filter((side) => side !== touch?.side).forEach((side) => keepClear(frame, side, ball, clearance));
    }
    if (!touch) return;
    const { side, foot, weight, lunge } = touch;
    blendFoot(frame, side, foot, weight);
    frame.pelvisHeight -= lunge * weight;
    frame.joints.head = multiply(frame.joints.head, rotationX(degrees(14) * weight));
  }
}

/** Only matters for a ball in front: a foot never needs to be shortened to less than standing. */
const keepClear = (frame: MotionFrame, side: Side, ball: Vec3, clearance: number): void => {
  const foot = frame.feet[side];
  if (!foot) return;
  const { x, y, z } = foot.position;
  const limit = Math.max(0, ball.z - clearance);
  if (ball.z < 0.2 || z <= limit) return;
  const weight = 1 - smoothstep(CLEARANCE_WIDTH - 0.06, CLEARANCE_WIDTH, Math.abs(ball.x - x));
  blendFoot(frame, side, { position: vec3(x, y, limit), pitch: foot.pitch }, weight);
};

import {
  add,
  clamp,
  degrees,
  horizontal,
  length,
  normalize,
  rotationY,
  scale,
  smoothstep,
  vec3,
} from '../../../../shared/math';
import type { LegMeasurements, Side } from '../../../ragdoll/SkeletonDefinition';
import type { KickPose } from '../../kick/KickPose';
import { poseArm } from '../armPose';
import { blendFoot } from '../blendFoot';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** How far in front of the body the support foot lands, and how far it may trail behind. */
const SUPPORT_REACH = 0.28;

/** Takes over the kicking leg, plants the other foot and balances the body around it. */
export class KickLayer implements MotionLayer {
  constructor(private readonly leg: LegMeasurements) {}

  apply(frame: MotionFrame, context: MotionContext): void {
    const { kick } = context;
    if (!kick) return;
    const { side, foot, weight, swing } = kick;
    const supportSide = side === 'right' ? 'left' : 'right';
    blendFoot(frame, side, foot, weight);
    this.plantSupportFoot(frame, supportSide, context, kick);

    // swing: -1 = leg drawn back, 1 = leg in front. The torso counter-rotates.
    const sign = side === 'right' ? 1 : -1;
    frame.joints.spine = rotationY(sign * swing * degrees(14) * weight);
    frame.joints.chest = rotationY(sign * swing * degrees(18) * weight);
    frame.leanForward += -swing * degrees(9) * weight;
    poseArm(frame, supportSide, { lower: degrees(35), swing: -swing * degrees(45) * weight, bend: degrees(25) });
    poseArm(frame, side, { lower: degrees(50), swing: swing * degrees(35) * weight, bend: degrees(30) });
  }

  /** A walking support leg would hit the ball first, so it stays on one spot while the body moves over it. */
  private plantSupportFoot(
    frame: MotionFrame,
    side: Side,
    { velocity }: MotionContext,
    { plantedFor, weight }: KickPose,
  ): void {
    if (plantedFor === null) return;
    const planar = horizontal(velocity);
    const speed = length(planar);
    const along = clamp(SUPPORT_REACH - speed * plantedFor, -SUPPORT_REACH, SUPPORT_REACH);
    const base = vec3((side === 'left' ? 1 : -1) * this.leg.hipOffset.x, this.leg.ankleHeight, 0);
    const position = add(base, scale(normalize(planar), along));
    blendFoot(frame, side, { position, pitch: 0 }, weight * smoothstep(0.5, 1.5, speed));
  }
}

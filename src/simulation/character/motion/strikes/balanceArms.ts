import { degrees, lerp } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';

/** Spreads the arms to stand on one leg. The arm across from the raised leg goes forward. */
export const balanceArms = (frame: MotionFrame, raisedLeg: Side, weight: number): void => {
  if (weight <= 0) return;
  for (const side of ['left', 'right'] as const) {
    poseArm(frame, side, {
      lower: degrees(lerp(72, 38, weight)),
      swing: degrees(side === raisedLeg ? -18 : 26) * weight,
      bend: degrees(lerp(20, 32, weight)),
    });
  }
};

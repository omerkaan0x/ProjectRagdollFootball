import type { LocomotionTuning } from '../../../../config/LocomotionTuning';
import { degrees, rotationX, vec3 } from '../../../../shared/math';
import type { LegMeasurements } from '../../../ragdoll/SkeletonDefinition';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** Relaxed standing: the base that every other layer builds on. */
export class StanceLayer implements MotionLayer {
  constructor(
    private readonly tuning: LocomotionTuning,
    private readonly leg: LegMeasurements,
    private readonly pelvisHeight: number,
  ) {}

  apply(frame: MotionFrame, { time }: MotionContext): void {
    const breath = Math.sin(time * 2.2);
    frame.pelvisHeight = this.pelvisHeight - this.tuning.crouch + breath * 0.004;
    frame.joints.chest = rotationX(breath * 0.012);

    const stanceWidth = this.leg.hipOffset.x + 0.015;
    frame.feet.left = { position: vec3(stanceWidth, this.leg.ankleHeight, 0.015), pitch: 0 };
    frame.feet.right = { position: vec3(-stanceWidth, this.leg.ankleHeight, -0.015), pitch: 0 };
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, { lower: degrees(72), swing: degrees(4) + breath * 0.02, bend: degrees(18) });
    }
  }
}

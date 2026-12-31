import { clamp, degrees, lerp, rotationX, slerp, smoothstep, vec3 } from '../../../../shared/math';
import type { LegMeasurements } from '../../../ragdoll/SkeletonDefinition';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

const SQUAT_HEIGHT = 0.42;

/** Goes through a squat on the way back to standing. Expects a standing pose from the layers before it. */
export class GetUpLayer implements MotionLayer {
  constructor(private readonly leg: LegMeasurements) {}

  apply(frame: MotionFrame, { standProgress }: MotionContext): void {
    const rise = smoothstep(0.35, 1, standProgress);
    const crouched = 1 - rise;
    frame.pelvisHeight = lerp(SQUAT_HEIGHT, frame.pelvisHeight, rise);
    frame.leanForward += degrees(28) * crouched;
    frame.joints.spine = slerp(frame.joints.spine, rotationX(degrees(18)), crouched);
    frame.joints.chest = slerp(frame.joints.chest, rotationX(degrees(14)), crouched);
    frame.joints.head = slerp(frame.joints.head, rotationX(degrees(-25)), crouched);

    const width = lerp(this.leg.hipOffset.x + 0.06, this.leg.hipOffset.x + 0.015, clamp(rise, 0, 1));
    frame.feet.left = { position: vec3(width, this.leg.ankleHeight, 0.03), pitch: degrees(12) * crouched };
    frame.feet.right = { position: vec3(-width, this.leg.ankleHeight, -0.03), pitch: degrees(12) * crouched };
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, {
        lower: lerp(degrees(60), degrees(72), rise),
        swing: lerp(degrees(55), degrees(4), rise),
        bend: degrees(20),
      });
    }
  }
}

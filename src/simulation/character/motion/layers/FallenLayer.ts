import { degrees, rotationX } from '../../../../shared/math';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionLayer } from '../MotionLayer';

/** Loose, slightly curled pose that limp muscles drift towards. */
export class FallenLayer implements MotionLayer {
  apply(frame: MotionFrame): void {
    frame.feet.left = null;
    frame.feet.right = null;
    frame.joints.spine = rotationX(degrees(10));
    frame.joints.chest = rotationX(degrees(10));
    frame.joints.head = rotationX(degrees(12));
    frame.joints.upperLegL = rotationX(degrees(-35));
    frame.joints.upperLegR = rotationX(degrees(-20));
    frame.joints.lowerLegL = rotationX(degrees(50));
    frame.joints.lowerLegR = rotationX(degrees(35));
    poseArm(frame, 'left', { lower: degrees(35), swing: degrees(35), bend: degrees(60) });
    poseArm(frame, 'right', { lower: degrees(35), swing: degrees(35), bend: degrees(60) });
  }
}

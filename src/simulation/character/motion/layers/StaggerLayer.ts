import { degrees } from '../../../../shared/math';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

const FLAIL_BELOW = 0.65;

/** Throws the arms out when balance is low. */
export class StaggerLayer implements MotionLayer {
  apply(frame: MotionFrame, { balance, time }: MotionContext): void {
    if (balance >= FLAIL_BELOW) return;
    const panic = 1 - balance / FLAIL_BELOW;
    const wave = Math.sin(time * 17) * degrees(35) * panic;
    poseArm(frame, 'left', { lower: degrees(70 - 65 * panic), swing: wave, bend: degrees(25) });
    poseArm(frame, 'right', { lower: degrees(70 - 65 * panic), swing: -wave, bend: degrees(25) });
    frame.pelvisHeight -= 0.05 * panic;
  }
}

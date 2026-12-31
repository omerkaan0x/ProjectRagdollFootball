import { degrees, lerp, rotationX } from '../../../../shared/math';
import type { SlideMotion } from '../../slide/SlideController';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionLayer } from '../MotionLayer';

const PELVIS_HEIGHT = 0.17;
const LEAN_BACK = degrees(62);

/** Lying back on one hip: one leg stretched towards the ball, the other one folded, one arm on the ground. */
export class SlideLayer implements MotionLayer {
  constructor(private readonly slide: SlideMotion) {}

  apply(frame: MotionFrame): void {
    const { lean, drop, leadingSide } = this.slide;
    const [lead, folded] = leadingSide === 'left' ? (['L', 'R'] as const) : (['R', 'L'] as const);
    frame.pelvisHeight = lerp(frame.pelvisHeight, PELVIS_HEIGHT, drop);
    frame.leanForward = -LEAN_BACK * lean;
    frame.feet.left = null;
    frame.feet.right = null;
    // The angles are measured from the leaning pelvis: 28 degrees would be a leg flat on the ground.
    frame.joints[`upperLeg${lead}`] = rotationX(degrees(-25));
    frame.joints[`lowerLeg${lead}`] = rotationX(degrees(4));
    frame.joints[`foot${lead}`] = rotationX(degrees(-10));
    frame.joints[`upperLeg${folded}`] = rotationX(degrees(-58));
    frame.joints[`lowerLeg${folded}`] = rotationX(degrees(85));
    frame.joints[`foot${folded}`] = rotationX(degrees(20));
    // The upper body curls up a little to look at the ball.
    frame.joints.spine = rotationX(degrees(10));
    frame.joints.chest = rotationX(degrees(12));
    frame.joints.head = rotationX(degrees(22));
    poseArm(frame, leadingSide === 'left' ? 'right' : 'left', { lower: degrees(30), swing: degrees(-45), bend: degrees(10) });
    poseArm(frame, leadingSide, { lower: degrees(25), swing: degrees(30), bend: degrees(30) });
  }
}

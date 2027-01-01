import type { StanceTuning } from '../../../../config/DefenceTuning';
import { add, degrees, multiply, rotationX, vec3 } from '../../../../shared/math';
import { SIDES } from '../../../ragdoll/SkeletonDefinition';
import type { DefensiveStance } from '../../defence/DefensiveStance';
import { signOf } from '../../strike/boot';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** Low, wide and ready to go either way, with the arms out and the eyes on the ball. */
export class DefenceLayer implements MotionLayer {
  constructor(
    private readonly tuning: StanceTuning,
    private readonly stance: DefensiveStance,
  ) {}

  apply(frame: MotionFrame, { gaitPhase }: MotionContext): void {
    const { share } = this.stance;
    if (share === 0) return;
    const { crouch, width, lean } = this.tuning;
    frame.pelvisHeight -= crouch * share;
    frame.leanForward += degrees(lean) * share;
    frame.joints.spine = multiply(frame.joints.spine, rotationX(degrees(8) * share));
    frame.joints.head = multiply(frame.joints.head, rotationX(degrees(-lean - 4) * share));
    const sway = Math.sin(gaitPhase * Math.PI * 2) * degrees(6);
    for (const side of SIDES) {
      const foot = frame.feet[side];
      if (foot) frame.feet[side] = { ...foot, position: add(foot.position, vec3(signOf(side) * width * share, 0, 0)) };
      if (share > 0.5) {
        poseArm(frame, side, { lower: degrees(42), swing: degrees(24) + signOf(side) * sway, bend: degrees(48) });
      }
    }
  }
}

import { degrees, multiply, rotationX, smoothstep, vec3 } from '../../../../shared/math';
import type { StrikeSwing } from '../../strike/Strike';
import { blendFoot, blendTargets } from '../blendFoot';
import type { FootTarget, MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import { balanceArms } from './balanceArms';
import type { StrikeMotion } from './StrikeMotion';
import type { SupportFoot } from './SupportFoot';

/** From the ball down to the ankle while the ball lies on the instep. */
const ANKLE_BELOW_BALL = 0.17;
const ANKLE_BEHIND_BALL = 0.1;

/** Raises the foot flat under the falling ball and gives it a short push. */
export class FootJuggleMotion implements StrikeMotion {
  constructor(private readonly support: SupportFoot) {}

  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void {
    const { side, progress, weight } = swing;
    const raised = weight * smoothstep(-1.05, -0.4, progress);
    blendFoot(frame, side, footFor(swing), raised);
    this.support.plant(frame, swing, context);
    frame.leanForward -= degrees(5) * raised;
    frame.joints.head = multiply(frame.joints.head, rotationX(degrees(16) * raised));
    balanceArms(frame, side, raised);
  }
}

const footFor = ({ contact: { x, y, z }, progress }: StrikeSwing): FootTarget => {
  const ankle = y - ANKLE_BELOW_BALL;
  const ready: FootTarget = { position: vec3(x, Math.max(0.14, ankle - 0.16), z - 0.2), pitch: degrees(8) };
  const atBall: FootTarget = { position: vec3(x, ankle, z - ANKLE_BEHIND_BALL), pitch: degrees(-4) };
  const pushed: FootTarget = { position: vec3(x, ankle + 0.07, z - ANKLE_BEHIND_BALL), pitch: degrees(-10) };
  // The body follows its pose with a delay, so the foot is on its way up before the contact.
  return progress < 0
    ? blendTargets(ready, atBall, smoothstep(-1, -0.2, progress))
    : blendTargets(atBall, pushed, smoothstep(-0.2, 0.6, progress));
};

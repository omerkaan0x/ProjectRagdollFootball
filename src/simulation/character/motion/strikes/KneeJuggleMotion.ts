import { degrees, lerp, multiply, rotationX, smoothstep, vec3 } from '../../../../shared/math';
import type { LegMeasurements } from '../../../ragdoll/SkeletonDefinition';
import { signOf } from '../../strike/boot';
import type { StrikeSwing } from '../../strike/Strike';
import { blendFoot } from '../blendFoot';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import { balanceArms } from './balanceArms';
import type { StrikeMotion } from './StrikeMotion';
import type { SupportFoot } from './SupportFoot';

/** Lifts the knee until the thigh is level and bounces the ball off it. */
export class KneeJuggleMotion implements StrikeMotion {
  constructor(
    private readonly leg: LegMeasurements,
    private readonly support: SupportFoot,
  ) {}

  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void {
    const { side, contact, progress, weight } = swing;
    const { upperLength, lowerLength, hipOffset } = this.leg;
    const raised = weight * smoothstep(-1, -0.15, progress);
    const thighAngle = degrees(lerp(-38, 4, smoothstep(-0.9, 0.2, progress)));
    const hipHeight = context.pelvisHeight + hipOffset.y;
    const knee = vec3(0, hipHeight + Math.sin(thighAngle) * upperLength, Math.cos(thighAngle) * upperLength);
    // The shin hangs down from the knee, with the heel slightly pulled in.
    const ankle = vec3(
      lerp(signOf(side) * hipOffset.x, contact.x, 0.5),
      knee.y - lowerLength * Math.cos(degrees(12)),
      knee.z - lowerLength * Math.sin(degrees(12)),
    );
    blendFoot(frame, side, { position: ankle, pitch: degrees(20) }, raised);
    this.support.plant(frame, swing, context);
    frame.leanForward -= degrees(7) * raised;
    frame.joints.head = multiply(frame.joints.head, rotationX(degrees(18) * raised));
    balanceArms(frame, side, raised);
  }
}

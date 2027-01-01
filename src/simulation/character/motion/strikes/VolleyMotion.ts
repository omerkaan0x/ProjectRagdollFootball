import { degrees, lerp, lerpVec, rotationX, rotationY, multiply, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { LegMeasurements } from '../../../ragdoll/SkeletonDefinition';
import { signOf } from '../../strike/boot';
import type { StrikeSwing } from '../../strike/Strike';
import { poseArm } from '../armPose';
import { blendFoot } from '../blendFoot';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import type { StrikeMotion } from './StrikeMotion';
import type { SupportFoot } from './SupportFoot';

/** The instep meets the ball, so the ankle stays behind and a little below it. */
const ANKLE_BEHIND_BALL = 0.2;
const ANKLE_BELOW_BALL = 0.03;
/** Radians by which the toes point away from the shin. */
const STRETCHED_FOOT = degrees(38);

/**
 * Swings the leg through a ball in the air. The higher the ball, the further the body leans away from it; for a ball
 * beside the player the leg comes around like a gate, for one in front it comes up from behind.
 */
export class VolleyMotion implements StrikeMotion {
  constructor(
    private readonly leg: LegMeasurements,
    private readonly support: SupportFoot,
  ) {}

  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void {
    const { side, contact, progress, weight } = swing;
    const sign = signOf(side);
    const hipHeight = context.pelvisHeight + this.leg.hipOffset.y;
    const sideways = smoothstep(0.05, 0.5, sign * contact.x - this.leg.hipOffset.x);
    const raised = smoothstep(-0.55, 0.2, contact.y - hipHeight);

    blendFoot(frame, side, { position: anklePath(swing, hipHeight, sideways), pitch: STRETCHED_FOOT, swingsFreely: true }, weight);
    this.support.plant(frame, swing, context);

    // The leg pulls the body along afterwards, so the body starts to straighten up as soon as the ball is gone.
    const lean = smoothstep(-1, 0, progress) * (1 - smoothstep(0, 1, progress)) * weight;
    frame.leanSideways += -sign * degrees(lerp(6, 14 + 18 * raised, sideways)) * lean;
    frame.leanForward += -degrees(lerp(8 + 16 * raised, 6, sideways)) * lean;
    frame.pelvisHeight -= 0.03 * lean;

    const turn = -sign * progress * weight;
    frame.joints.spine = rotationY(turn * degrees(16));
    frame.joints.chest = multiply(rotationY(turn * degrees(22)), rotationX(degrees(10) * lean));
    frame.joints.head = rotationX(degrees(14) * lean);
    const other = side === 'left' ? 'right' : 'left';
    poseArm(frame, other, { lower: degrees(lerp(60, 8, weight)), swing: -progress * degrees(50) * weight, bend: degrees(20) });
    poseArm(frame, side, { lower: degrees(lerp(60, 30, weight)), swing: progress * degrees(45) * weight, bend: degrees(30) });
  }
}

const anklePath = ({ side, contact, progress, power }: StrikeSwing, hipHeight: number, sideways: number): Vec3 => {
  const sign = signOf(side);
  const atBall = vec3(contact.x, contact.y - ANKLE_BELOW_BALL, contact.z - ANKLE_BEHIND_BALL);
  if (progress < 0) {
    const draw = lerp(0.3, 0.48, power);
    // Already half as high as the ball, so that the last bit is a swing and not a climb.
    const height = lerp(hipHeight - 0.5, atBall.y, 0.3 + 0.35 * sideways);
    const back = vec3(sign * lerp(0.14, 0.4, sideways), height, -draw);
    return lerpVec(back, atBall, smoothstep(-1, 0, progress));
  }
  const through = vec3(sign * lerp(0, -0.12, sideways), atBall.y + lerp(0.18, 0.02, sideways), 0.62);
  return lerpVec(atBall, through, progress);
};

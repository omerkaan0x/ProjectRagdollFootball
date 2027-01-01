import { clamp, degrees, lerp, rotationY, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import { signOf } from '../../strike/boot';
import type { StrikeSwing } from '../../strike/Strike';
import { poseArm } from '../armPose';
import { blendFoot, blendTargets } from '../blendFoot';
import type { FootTarget, MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import type { StrikeMotion } from './StrikeMotion';
import type { SupportFoot } from './SupportFoot';

const ANKLE_BEHIND_BALL = 0.24;
const ANKLE_ABOVE_BALL = 0.05;
const MAX_REACH = 0.62;
/** The boot scrapes the ground and gets stuck below this ankle height, or when it points down too far. */
const MIN_ANKLE_HEIGHT = 0.2;

/** The classic shot: leg back, through the ball and up, with the other foot planted beside it. */
export class GroundKickMotion implements StrikeMotion {
  constructor(private readonly support: SupportFoot) {}

  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void {
    const { side, progress, weight } = swing;
    const supportSide = side === 'right' ? 'left' : 'right';
    blendFoot(frame, side, footOn(swing), weight);
    this.support.plant(frame, swing, context);

    // The torso turns against the leg.
    const turn = -signOf(side) * progress * weight;
    frame.joints.spine = rotationY(turn * degrees(14));
    frame.joints.chest = rotationY(turn * degrees(18));
    frame.leanForward += -progress * degrees(9) * weight;
    poseArm(frame, supportSide, { lower: degrees(35), swing: -progress * degrees(45) * weight, bend: degrees(25) });
    poseArm(frame, side, { lower: degrees(50), swing: progress * degrees(35) * weight, bend: degrees(30) });
  }
}

const footOn = ({ side, contact, power, progress }: StrikeSwing): FootTarget => {
  const back = drawnBack(signOf(side), power);
  const atBall: FootTarget = { position: ankleAt(contact), pitch: degrees(6) };
  if (progress < 0) return blendTargets(back, atBall, smoothstep(-1, 0, progress));
  return blendTargets(atBall, followedThrough(signOf(side), power), progress);
};

const ankleAt = (ball: Vec3): Vec3 =>
  vec3(
    clamp(ball.x, -0.35, 0.35),
    clamp(ball.y + ANKLE_ABOVE_BALL, MIN_ANKLE_HEIGHT, 0.6),
    clamp(ball.z - ANKLE_BEHIND_BALL, -0.1, MAX_REACH),
  );

const drawnBack = (sign: number, power: number): FootTarget => {
  const reach = lerp(0.18, 0.45, power);
  return { position: vec3(sign * 0.13, 0.3 + reach * 0.35, -reach), pitch: degrees(lerp(8, 35, power)) };
};

const followedThrough = (sign: number, power: number): FootTarget => ({
  position: vec3(sign * 0.03, lerp(0.3, 0.62, power), 0.62),
  pitch: degrees(-10),
});

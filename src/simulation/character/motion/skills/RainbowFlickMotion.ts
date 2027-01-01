import type { RainbowTuning } from '../../../../config/SkillTuning';
import { clamp, degrees, lerp, rotationX, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { LegMeasurements, Side } from '../../../ragdoll/SkeletonDefinition';
import type { TouchFootwork } from '../../dribble/TouchFootwork';
import type { SkillAct } from '../../skills/Skill';
import { signOf } from '../../strike/boot';
import { poseArm } from '../armPose';
import { blendFoot, blendTargets } from '../blendFoot';
import type { FootTarget, MotionFrame } from '../MotionFrame';
import { during } from './during';
import type { SkillMotion } from './SkillMotion';
import { stepOntoBall } from './stepOntoBall';

/** Seconds before the heel touch at which the sole lets go of the ball, and at which the heel starts to swing. */
const RELEASE = 0.1;
const HEEL_SWING = 0.13;
/** Metres in front of the body at which the other foot lands after it has stepped over the ball. */
const STEP_LENGTH = 0.28;
/** From the ball forward and up to the ankle while the heel meets it. */
const ANKLE_AHEAD_OF_BALL = 0.21;
const ANKLE_ABOVE_BALL = 0.05;

/** One sole drags the ball back while the other foot steps over it. Then that foot's heel sends it up behind the back. */
export class RainbowFlickMotion implements SkillMotion {
  constructor(
    private readonly tuning: RainbowTuning,
    private readonly leg: LegMeasurements,
    private readonly footwork: TouchFootwork,
  ) {}

  apply(frame: MotionFrame, { side, time, ball }: SkillAct): void {
    const { dragTouch, heelTouch, duration } = this.tuning;
    const other = side === 'left' ? 'right' : 'left';
    const isDragging = during(time, dragTouch - 0.02, heelTouch - RELEASE, 0.11, 0.07);
    const isBusy = smoothstep(0.02, 0.12, time) * (1 - smoothstep(duration - 0.14, duration, time));
    blendFoot(frame, side, this.stepAside(side, time), isBusy * smoothstep(heelTouch - RELEASE, heelTouch - 0.03, time));
    stepOntoBall(frame, side, this.footwork.soleOnTop(ball), isDragging);

    const swing = smoothstep(heelTouch - HEEL_SWING, heelTouch - 0.02, time);
    blendFoot(frame, other, blendTargets(this.stepOver(other, time), heelFlick(ball, time - heelTouch), swing), isBusy);

    // The upper body bows to let the ball pass behind the head.
    const bow = during(time, heelTouch - 0.05, heelTouch + 0.12, 0.25, 0.16);
    frame.leanForward = lerp(frame.leanForward, degrees(17), bow);
    frame.pelvisHeight -= 0.04 * bow;
    frame.joints.spine = rotationX(degrees(9) * bow);
    frame.joints.chest = rotationX(degrees(8) * bow);
    frame.joints.head = rotationX(degrees(-14) * bow);
    for (const arm of ['left', 'right'] as const) {
      poseArm(frame, arm, {
        lower: degrees(lerp(70, 40, bow)),
        swing: degrees(lerp(10, 20, bow)),
        bend: degrees(lerp(25, 35, bow)),
      });
    }
  }

  /** Lets go of the ball and carries the body, well out of the way of the rising ball. */
  private stepAside(side: Side, time: number): FootTarget {
    const carry = clamp((time - this.tuning.heelTouch + 0.05) / 0.2, 0, 1);
    return { position: vec3(signOf(side) * 0.22, this.leg.ankleHeight, lerp(0.08, -0.3, carry)), pitch: 0 };
  }

  /** Over the ball to the front, where the foot then stays on its spot while the body moves over it. */
  private stepOver(side: Side, time: number): FootTarget {
    const landing = this.tuning.heelTouch - HEEL_SWING - 0.03;
    const x = signOf(side) * (this.leg.hipOffset.x + 0.05);
    const step = clamp((time - 0.03) / (landing - 0.03), 0, 1);
    const height = this.leg.ankleHeight + 0.25 * Math.sin(Math.PI * step);
    const along = lerp(-0.15, STEP_LENGTH, smoothstep(0, 1, step));
    return { position: vec3(x, height, along), pitch: degrees(10) * Math.sin(Math.PI * step) };
  }
}

/** Meets the ball with the heel and pulls it up. */
const heelFlick = ({ x, y, z }: Vec3, sinceTouch: number): FootTarget => {
  const touching: FootTarget = {
    position: vec3(x, Math.min(y, 0.16) + ANKLE_ABOVE_BALL, Math.max(z, -0.6) + ANKLE_AHEAD_OF_BALL),
    pitch: degrees(20),
  };
  const raised: FootTarget = { position: vec3(x, 0.52, -0.36), pitch: degrees(66) };
  return blendTargets(touching, raised, smoothstep(0, 0.13, sinceTouch));
};

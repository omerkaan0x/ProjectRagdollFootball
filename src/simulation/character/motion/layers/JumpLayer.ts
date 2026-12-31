import type { JumpTuning } from '../../../../config/JumpTuning';
import { degrees, lerp, lerpVec, smoothstep, vec3 } from '../../../../shared/math';
import type { LegMeasurements, Side } from '../../../ragdoll/SkeletonDefinition';
import type { JumpMotion } from '../../jump/JumpController';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** Pelvis-to-ankle distance at take-off, with the knees pulled up, and with them ready to absorb a landing. */
const STRETCHED_LEG = 0.74;
const TUCKED_LEG = 0.52;
const LANDING_LEG = 0.68;
/** The legs are split front and back in the air. */
const SPLIT = 0.13;

interface AirFeet {
  /** Metres from the pelvis down to the ankles. */
  readonly legLength: number;
  readonly split: number;
  readonly weight: number;
}

/** Crouch, arm swing, tucked legs and a soft landing. */
export class JumpLayer implements MotionLayer {
  constructor(
    private readonly tuning: JumpTuning,
    private readonly leg: LegMeasurements,
    private readonly jump: JumpMotion,
  ) {}

  apply(frame: MotionFrame, context: MotionContext): void {
    const { phase, progress } = this.jump;
    switch (phase) {
      case 'crouching':
        this.crouch(frame, smoothstep(0, 1, progress));
        break;
      case 'pushing':
        // The feet already follow the body here. If they stayed down until take-off, the legs would yank
        // the torso back hard enough to count as a hit.
        this.liftFeet(frame, context, { legLength: STRETCHED_LEG, split: 0, weight: smoothstep(0, 0.6, progress) });
        this.raiseArms(frame, smoothstep(0, 1, progress));
        break;
      case 'airborne': {
        const tuck = Math.sin(Math.PI * progress);
        const legLength = lerp(progress < 0.5 ? STRETCHED_LEG : LANDING_LEG, TUCKED_LEG, tuck);
        this.liftFeet(frame, context, { legLength, split: SPLIT * tuck, weight: 1 });
        this.raiseArms(frame, 1);
        break;
      }
      case 'landing':
        this.crouch(frame, 1 - smoothstep(0, 1, progress));
        break;
      case 'finished':
        break;
    }
  }

  private crouch(frame: MotionFrame, amount: number): void {
    frame.pelvisHeight -= this.tuning.crouchDepth * amount;
    frame.leanForward += degrees(12) * amount;
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, { lower: degrees(65), swing: degrees(-35) * amount, bend: degrees(25) });
    }
  }

  private raiseArms(frame: MotionFrame, amount: number): void {
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, {
        lower: degrees(lerp(65, 35, amount)),
        swing: degrees(lerp(-35, 55, amount)),
        bend: degrees(35),
      });
    }
  }

  /** Hangs the feet at a distance below the pelvis, but never below the ground. */
  private liftFeet(
    frame: MotionFrame,
    { pelvisHeight, velocity }: MotionContext,
    { legLength, split, weight }: AirFeet,
  ): void {
    const height = Math.max(this.leg.ankleHeight, pelvisHeight - legLength);
    // Toes hang down while rising and come up to meet the ground.
    const pitch = degrees(velocity.y > 0 ? 25 : 5) * weight;
    const place = (side: Side, sign: number): void => {
      const target = vec3(sign * this.leg.hipOffset.x, height, sign * split);
      frame.feet[side] = { position: lerpVec(frame.feet[side]?.position ?? target, target, weight), pitch };
    };
    place('left', 1);
    place('right', -1);
  }
}

import { clamp, degrees, horizontal, length, lerp, rotationY, smoothstep, vec3 } from '../../../../shared/math';
import type { LegMeasurements } from '../../../ragdoll/SkeletonDefinition';
import type { TouchFootwork } from '../../dribble/TouchFootwork';
import { signOf } from '../../strike/boot';
import type { StrikeSwing } from '../../strike/Strike';
import { blendFoot } from '../blendFoot';
import type { FootTarget, MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import { balanceArms } from './balanceArms';
import type { StrikeMotion } from './StrikeMotion';
import type { SupportFoot } from './SupportFoot';

/** The toes go a little into the ball, so that the touch really happens. */
const ANKLE_BEHIND_BALL = 0.27;
/** Metres in front of the body at which the leg is stretched. */
const MAX_REACH = 0.68;
const MAX_SIDE = 0.35;
/** Clearance between the boot and the grass. */
const LIFT = 0.04;
/** How far the pelvis sinks at least and at most, in metres. */
const MIN_LUNGE = 0.16;
const MAX_LUNGE = 0.3;
/** Metres by which the foot hooks the ball aside after it has met it. */
const HOOK = 0.14;

/** A low lunge: one leg stretched to the ball with the toes up, the other one bent and carrying the body. */
export class StandingTackleMotion implements StrikeMotion {
  constructor(
    private readonly leg: LegMeasurements,
    private readonly footwork: TouchFootwork,
    private readonly support: SupportFoot,
    /** Height of the pelvis while standing. */
    private readonly standingHeight: number,
  ) {}

  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void {
    const { side, progress, weight } = swing;
    const supportSide = side === 'left' ? 'right' : 'left';
    // The body goes down first, or the leg would swing up like in a shot.
    const sunk = weight * smoothstep(-1.2, -0.5, progress);
    const reached = weight * smoothstep(-0.9, -0.1, progress);
    const target = this.footAt(swing);
    const low = this.standingHeight - clamp(this.footwork.lungeFor(side, target), MIN_LUNGE, MAX_LUNGE);
    frame.pelvisHeight = lerp(frame.pelvisHeight, Math.min(frame.pelvisHeight, low), sunk);

    const isSlow = 1 - smoothstep(0.5, 1.5, length(horizontal(context.velocity)));
    const below = { position: vec3(signOf(supportSide) * 0.16, this.leg.ankleHeight, -0.04), pitch: 0 };
    blendFoot(frame, supportSide, below, weight * isSlow);
    this.support.plant(frame, swing, context);
    blendFoot(frame, side, target, reached);

    frame.leanForward = lerp(frame.leanForward, degrees(10), reached);
    frame.joints.spine = rotationY(-signOf(side) * degrees(12) * reached);
    balanceArms(frame, side, reached);
  }

  private footAt({ side, contact: { x, y, z }, progress }: StrikeSwing): FootTarget {
    const hook = signOf(side) * HOOK * smoothstep(0, 1, progress);
    return {
      position: vec3(
        clamp(x, -MAX_SIDE, MAX_SIDE) + hook,
        this.leg.ankleHeight + LIFT + Math.max(0, y - 0.14),
        clamp(z - ANKLE_BEHIND_BALL, 0.1, MAX_REACH),
      ),
      pitch: degrees(-12),
    };
  }
}

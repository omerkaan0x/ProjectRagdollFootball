import type { RouletteTuning } from '../../../../config/SkillTuning';
import { degrees, lerp, rotationY } from '../../../../shared/math';
import type { TouchFootwork } from '../../dribble/TouchFootwork';
import type { SkillAct } from '../../skills/Skill';
import { signOf } from '../../strike/boot';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import { during } from './during';
import type { SkillMotion } from './SkillMotion';
import { stepOntoBall } from './stepOntoBall';

/** Seconds for which a sole stays on the ball and drags it. */
const DRAG_TIME = 0.17;

/** One sole after the other goes onto the ball while the shoulders lead the spin. */
export class RouletteMotion implements SkillMotion {
  constructor(
    private readonly tuning: RouletteTuning,
    private readonly footwork: TouchFootwork,
  ) {}

  apply(frame: MotionFrame, { side, time, ball }: SkillAct): void {
    const { firstTouch, secondTouch, turnFrom, turnTo } = this.tuning;
    const other = side === 'left' ? 'right' : 'left';
    const first = during(time, firstTouch - 0.02, firstTouch + DRAG_TIME, 0.11, 0.09);
    const second = during(time, secondTouch - 0.03, secondTouch + DRAG_TIME, 0.16, 0.09);
    const sole = this.footwork.soleOnTop(ball);
    stepOntoBall(frame, side, sole, first);
    stepOntoBall(frame, other, sole, second);

    const spin = during(time, turnFrom + 0.1, turnTo - 0.15, 0.1, 0.15);
    const lead = -signOf(side) * spin;
    frame.joints.spine = rotationY(degrees(12) * lead);
    frame.joints.chest = rotationY(degrees(16) * lead);
    frame.joints.head = rotationY(degrees(28) * lead);
    frame.pelvisHeight -= 0.05 * spin;
    frame.leanForward += degrees(6) * spin;
    for (const arm of ['left', 'right'] as const) {
      poseArm(frame, arm, {
        lower: degrees(lerp(70, 32, spin)),
        swing: degrees(arm === side ? 25 : -20) * spin,
        bend: degrees(lerp(25, 40, spin)),
      });
    }
  }
}

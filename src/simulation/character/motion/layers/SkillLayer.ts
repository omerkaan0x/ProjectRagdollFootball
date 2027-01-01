import type { SkillName } from '../../skills/Skill';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';
import type { SkillMotion } from '../skills/SkillMotion';

/** Hands the body over to the motion of the current skill. */
export class SkillLayer implements MotionLayer {
  constructor(private readonly motions: Readonly<Record<SkillName, SkillMotion>>) {}

  apply(frame: MotionFrame, { skill }: MotionContext): void {
    if (skill) this.motions[skill.name].apply(frame, skill);
  }
}

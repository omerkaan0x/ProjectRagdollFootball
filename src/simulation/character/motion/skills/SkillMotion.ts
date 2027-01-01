import type { SkillAct } from '../../skills/Skill';
import type { MotionFrame } from '../MotionFrame';

/** What one skill looks like. */
export interface SkillMotion {
  apply(frame: MotionFrame, act: SkillAct): void;
}

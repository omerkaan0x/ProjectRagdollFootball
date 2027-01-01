import type { Vec3 } from '../../../shared/math';
import type { TouchPose } from '../dribble/TouchPose';
import type { SkillAct } from '../skills/Skill';
import type { StrikeSwing } from '../strike/Strike';
import type { MotionFrame } from './MotionFrame';

/** Read-only facts that motion layers may react to. Vectors are in heading space. */
export interface MotionContext {
  readonly time: number;
  /** 0 to 1 within the current stride. */
  readonly gaitPhase: number;
  /** 1 = normal steps, 2 = twice as many that are half as long. */
  readonly quickness: number;
  /** Current height of the pelvis above the ground. */
  readonly pelvisHeight: number;
  readonly velocity: Vec3;
  readonly acceleration: Vec3;
  readonly strike: StrikeSwing | null;
  readonly skill: SkillAct | null;
  readonly touch: TouchPose | null;
  /** The ball while the player dribbles it. */
  readonly ball: Vec3 | null;
  /** 0 = lying, 1 = standing. Only changes while getting up. */
  readonly standProgress: number;
  /** 1 = steady, 0 = about to fall. */
  readonly balance: number;
}

/** Adds one behaviour to the pose. New moves are new layers; existing ones stay untouched. */
export interface MotionLayer {
  apply(frame: MotionFrame, context: MotionContext): void;
}

import { IDENTITY, type Quat, type Vec3 } from '../../../shared/math';
import { JOINT_NAMES, type JointName, type Side } from '../../ragdoll/SkeletonDefinition';

export interface FootTarget {
  /** Ankle position in heading space: origin on the ground below the pelvis, +Z forward, +X left. */
  readonly position: Vec3;
  /** Radians. Positive points the toes down. */
  readonly pitch: number;
  /**
   * The leg swings through the air: the knee bends the way the body faces, however far it leans, and `pitch` is
   * measured from the shin instead of the ground.
   */
  readonly swingsFreely?: boolean;
  /** 0 = the leg keeps following `joints`, 1 = it goes to the target. 1 when left out. */
  readonly share?: number;
}

/** The pose wanted for this tick. Layers fill it in one after another. */
export interface MotionFrame {
  pelvisHeight: number;
  leanForward: number;
  leanSideways: number;
  readonly joints: Record<JointName, Quat>;
  /** While `null`, the leg follows `joints` instead of inverse kinematics. */
  readonly feet: Record<Side, FootTarget | null>;
}

export const createMotionFrame = (pelvisHeight: number): MotionFrame => ({
  pelvisHeight,
  leanForward: 0,
  leanSideways: 0,
  joints: Object.fromEntries(JOINT_NAMES.map((name) => [name, IDENTITY])) as Record<JointName, Quat>,
  feet: { left: null, right: null },
});

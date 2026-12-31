import type { Quat, Vec3 } from '../../shared/math';
import type { JointPose, PartName } from './SkeletonDefinition';
import type { RigidBody } from '../physics/RigidBody';

/**
 * External support for the pelvis. Muscles alone cannot keep a cheap-to-simulate biped upright, so the
 * pelvis is pulled towards a target with limited force. The limits are what lets hits knock it over.
 */
export interface PelvisDriveCommand {
  readonly orientation: Quat;
  readonly velocity: Vec3;
  readonly height: number;
  /** 0 = no help at all, 1 = full support. */
  readonly uprightStrength: number;
  readonly supportStrength: number;
}

export interface Ragdoll {
  readonly mass: number;
  part(name: PartName): RigidBody;
  /** Rotation of every joint relative to its parent, where identity is the T-pose. */
  driveJoints(pose: JointPose, dt: number): void;
  /** Scales every muscle. 0 = limp, 1 = full strength. */
  setMuscleStrength(strength: number): void;
  /** `null` releases the pelvis completely. */
  drivePelvis(command: PelvisDriveCommand | null): void;
  /** Removes the body from the world. */
  dispose(): void;
}

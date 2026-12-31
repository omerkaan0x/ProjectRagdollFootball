import type { PelvisDriveCommand, Ragdoll } from '../../ragdoll/Ragdoll';
import { JOINT_NAMES, PART_NAMES, type JointName, type JointPose, type PartName } from '../../ragdoll/SkeletonDefinition';
import type { RigidBody } from '../RigidBody';
import type { JoltMuscle } from './JoltMuscle';
import type { JoltPelvisDrive } from './JoltPelvisDrive';

export class JoltRagdoll implements Ragdoll {
  readonly mass: number;

  constructor(
    private readonly parts: Readonly<Record<PartName, RigidBody>>,
    private readonly muscles: Readonly<Record<JointName, JoltMuscle>>,
    private readonly pelvisDrive: JoltPelvisDrive,
    private readonly removeFromWorld: () => void,
  ) {
    this.mass = PART_NAMES.reduce((sum, name) => sum + parts[name].mass, 0);
  }

  part(name: PartName): RigidBody {
    return this.parts[name];
  }

  driveJoints(pose: JointPose, dt: number): void {
    JOINT_NAMES.forEach((name) => this.muscles[name].setTarget(pose[name], dt));
  }

  setMuscleStrength(strength: number): void {
    JOINT_NAMES.forEach((name) => this.muscles[name].setStrength(strength));
  }

  drivePelvis(command: PelvisDriveCommand | null): void {
    this.pelvisDrive.apply(command);
  }

  dispose(): void {
    this.removeFromWorld();
  }
}

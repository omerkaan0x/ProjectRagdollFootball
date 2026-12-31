import { compose, rotationX, rotationY, rotationZ, type Quat } from '../../../shared/math';
import type { MotionFrame } from './MotionFrame';
import type { Side } from '../../ragdoll/SkeletonDefinition';

export interface ArmPose {
  /** Radians below the horizontal T-pose. */
  readonly lower: number;
  /** Radians. Positive swings the arm forward. */
  readonly swing: number;
  /** Radians of elbow flexion. */
  readonly bend: number;
}

const signOf = (side: Side): number => (side === 'left' ? 1 : -1);

const shoulderRotation = (side: Side, { lower, swing }: ArmPose): Quat =>
  compose(rotationX(-swing), rotationZ(-signOf(side) * lower));

const elbowRotation = (side: Side, { bend }: ArmPose): Quat => rotationY(-signOf(side) * bend);

export const poseArm = (frame: MotionFrame, side: Side, pose: ArmPose): void => {
  frame.joints[side === 'left' ? 'upperArmL' : 'upperArmR'] = shoulderRotation(side, pose);
  frame.joints[side === 'left' ? 'lowerArmL' : 'lowerArmR'] = elbowRotation(side, pose);
};

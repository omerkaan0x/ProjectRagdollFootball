import type { Quat, Vec3 } from '../../shared/math';
import type { PlacedShape } from '../physics/Shape';

export const PART_NAMES = [
  'pelvis',
  'spine',
  'chest',
  'head',
  'upperArmL',
  'lowerArmL',
  'upperArmR',
  'lowerArmR',
  'upperLegL',
  'lowerLegL',
  'footL',
  'upperLegR',
  'lowerLegR',
  'footR',
] as const;

export type PartName = (typeof PART_NAMES)[number];
export type JointName = Exclude<PartName, 'pelvis'>;
export type JointPose = Readonly<Record<JointName, Quat>>;
export const SIDES = ['left', 'right'] as const;
export type Side = (typeof SIDES)[number];

export const footOf = (side: Side): 'footL' | 'footR' => (side === 'left' ? 'footL' : 'footR');

export const JOINT_NAMES = PART_NAMES.filter((name): name is JointName => name !== 'pelvis');

export interface MuscleDefinition {
  /** N·m per radian. */
  readonly stiffness: number;
  /** N·m per radian per second. */
  readonly damping: number;
  /** N·m. */
  readonly maxTorque: number;
}

export interface JointDefinition {
  readonly parent: PartName;
  /** Axes are given in the T-pose. The limb may spin around `twistAxis` and swing away from it. */
  readonly twistAxis: Vec3;
  readonly planeAxis: Vec3;
  /** Rotation at the centre of the swing limits, for joints that bend further one way than the other. */
  readonly limitCentre: Quat;
  readonly twistMin: number;
  readonly twistMax: number;
  /** Swing limit towards `planeAxis`. */
  readonly planeSwing: number;
  /** Swing limit perpendicular to `planeAxis`. */
  readonly normalSwing: number;
  readonly muscle: MuscleDefinition;
}

export interface PartDefinition {
  /** Joint position in the T-pose, in character space (feet at y = 0, facing +Z). */
  readonly origin: Vec3;
  readonly mass: number;
  readonly friction: number;
  readonly collider: PlacedShape;
  readonly joint: JointDefinition | null;
}

export interface SkeletonDefinition {
  readonly parts: Readonly<Record<PartName, PartDefinition>>;
  /** Pairs within one ragdoll that collide. All other pairs of the same ragdoll are ignored. */
  readonly selfCollisions: readonly (readonly [PartName, PartName])[];
}

/** Box collider of a boot, relative to the ankle. */
export interface BootShape {
  readonly halfExtents: Vec3;
  readonly offset: Vec3;
}

export interface LegMeasurements {
  readonly hipOffset: Vec3;
  readonly upperLength: number;
  readonly lowerLength: number;
  readonly ankleHeight: number;
}

import { add, multiply, rotate, sub, type Quat, type Transform, type Vec3 } from '../../shared/math';
import type { Ragdoll } from './Ragdoll';
import { PART_NAMES, type JointPose, type PartName, type SkeletonDefinition } from './SkeletonDefinition';

/**
 * Hangs every part on its parent, starting at the pelvis. `rotationOf` gets the rotation of the parent.
 * Parents come first in `PART_NAMES`, which is also the order of the result.
 */
export const assembleBody = (
  { parts }: SkeletonDefinition,
  pelvis: Vec3,
  rotationOf: (name: PartName, parent: Quat | null) => Quat,
): readonly Transform[] => {
  const placed = new Map<PartName, Transform>();
  PART_NAMES.forEach((name) => {
    const { origin, joint } = parts[name];
    const parent = joint && placed.get(joint.parent);
    const position = parent ? add(parent.position, rotate(parent.rotation, sub(origin, parts[joint.parent].origin))) : pelvis;
    placed.set(name, { position, rotation: rotationOf(name, parent?.rotation ?? null) });
  });
  return [...placed.values()];
};

/** Puts the body into a pose at once, where the muscles alone would take a moment. */
export const poseBody = (ragdoll: Ragdoll, skeleton: SkeletonDefinition, pelvis: Transform, joints: JointPose): void => {
  const parts = assembleBody(skeleton, pelvis.position, (name, parent) =>
    parent && name !== 'pelvis' ? multiply(parent, joints[name]) : pelvis.rotation,
  );
  PART_NAMES.forEach((name, index) => ragdoll.part(name).teleport(parts[index]!));
};

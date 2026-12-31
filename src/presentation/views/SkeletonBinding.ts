import { Quaternion, Vector3, type Object3D } from 'three';
import type { Transform } from '../../shared/math';
import { PART_NAMES, type PartName, type SkeletonDefinition } from '../../simulation/ragdoll/SkeletonDefinition';

/** Parents come before children. Bones without a body of their own follow the nearest one. */
const BONE_PARTS: readonly (readonly [bone: string, part: PartName])[] = [
  ['Hips', 'pelvis'],
  ['Spine', 'spine'],
  ['Chest', 'chest'],
  ['Neck', 'head'],
  ['Head', 'head'],
  ['UpperArm_L', 'upperArmL'],
  ['LowerArm_L', 'lowerArmL'],
  ['Hand_L', 'lowerArmL'],
  ['UpperArm_R', 'upperArmR'],
  ['LowerArm_R', 'lowerArmR'],
  ['Hand_R', 'lowerArmR'],
  ['UpperLeg_L', 'upperLegL'],
  ['LowerLeg_L', 'lowerLegL'],
  ['Foot_L', 'footL'],
  ['UpperLeg_R', 'upperLegR'],
  ['LowerLeg_R', 'lowerLegR'],
  ['Foot_R', 'footR'],
];

interface BoundBone {
  readonly bone: Object3D;
  readonly partIndex: number;
  readonly restRotation: Quaternion;
}

/** Copies body rotations to the bones of the visible model. Bone lengths stay as modelled. */
export class SkeletonBinding {
  private readonly bones: readonly BoundBone[];
  private readonly rootOffset: Vector3;
  private readonly rotation = new Quaternion();
  private readonly parentRotation = new Quaternion();

  /** `model` must still be in its T-pose at the origin. */
  constructor(model: Object3D, skeleton: SkeletonDefinition) {
    model.updateMatrixWorld(true);
    this.bones = BONE_PARTS.map(([name, part]) => {
      const bone = model.getObjectByName(name);
      if (!bone) throw new Error(`The model has no bone called "${name}"`);
      return { bone, partIndex: PART_NAMES.indexOf(part), restRotation: bone.getWorldQuaternion(new Quaternion()) };
    });
    const hips = this.bones[0]!.bone.getWorldPosition(new Vector3());
    this.rootOffset = hips.sub(new Vector3().copy(skeleton.parts.pelvis.origin));
  }

  apply(parts: readonly Transform[]): void {
    this.bones.forEach(({ bone, partIndex, restRotation }, index) => {
      const part = parts[partIndex]!;
      const parent = bone.parent!;
      if (index === 0) {
        bone.position.copy(this.rootOffset).applyQuaternion(this.rotation.copy(part.rotation)).add(part.position as Vector3);
        parent.worldToLocal(bone.position);
      }
      parent.getWorldQuaternion(this.parentRotation).invert();
      bone.quaternion.copy(this.parentRotation).multiply(this.rotation.copy(part.rotation)).multiply(restRotation);
      bone.updateMatrixWorld(true);
    });
  }
}

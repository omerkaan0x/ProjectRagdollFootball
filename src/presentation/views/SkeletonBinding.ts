import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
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
  /** Its rotation in the world. */
  readonly rotation: Quaternion;
  /** The rotation in the world of what it hangs on: of another bone, or of the model. */
  readonly parentRotation: Quaternion;
}

/** Copies body rotations to the bones of the visible model. Bone lengths stay as modelled. */
export class SkeletonBinding {
  private readonly bones: readonly BoundBone[];
  private readonly rootOffset: Vector3;
  /** From the world to the model, which itself never moves. */
  private readonly toModel: Matrix4;
  private readonly rotation = new Quaternion();

  /** `model` must still be in its T-pose at the origin. */
  constructor(model: Object3D, skeleton: SkeletonDefinition) {
    model.updateMatrixWorld(true);
    const rotations = new Map<Object3D, Quaternion>();
    this.bones = BONE_PARTS.map(([name, part]) => {
      const bone = model.getObjectByName(name);
      if (!bone) throw new Error(`The model has no bone called "${name}"`);
      const rotation = bone.getWorldQuaternion(new Quaternion());
      rotations.set(bone, rotation);
      const parentRotation = rotations.get(bone.parent!) ?? bone.parent!.getWorldQuaternion(new Quaternion());
      return { bone, partIndex: PART_NAMES.indexOf(part), restRotation: rotation.clone(), rotation, parentRotation };
    });
    const { bone: hips } = this.bones[0]!;
    this.rootOffset = hips.getWorldPosition(new Vector3()).sub(new Vector3().copy(skeleton.parts.pelvis.origin));
    this.toModel = hips.parent!.matrixWorld.clone().invert();
  }

  apply(parts: readonly Transform[]): void {
    const { bone: hips, partIndex: pelvis } = this.bones[0]!;
    const { position, rotation: turn } = parts[pelvis]!;
    hips.position.copy(this.rootOffset).applyQuaternion(this.rotation.copy(turn)).add(position as Vector3).applyMatrix4(this.toModel);
    for (const { bone, partIndex, restRotation, rotation, parentRotation } of this.bones) {
      rotation.copy(parts[partIndex]!.rotation).multiply(restRotation);
      bone.quaternion.copy(parentRotation).invert().multiply(rotation);
    }
  }
}

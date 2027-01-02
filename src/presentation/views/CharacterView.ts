import { Group, Mesh, MeshDepthMaterial, SkinnedMesh, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { SkeletonDefinition } from '../../simulation/ragdoll/SkeletonDefinition';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import { SkeletonBinding } from './SkeletonBinding';
import type { PlayerView } from './SquadView';

/** Three would share one material between all shadows and adapt it at every change between a player and something else. */
const SHADOW = new MeshDepthMaterial();

/** The visible footballer. */
export class CharacterView extends Group implements PlayerView {
  private readonly binding: SkeletonBinding;
  /** Everything else is shared with the other players. */
  private readonly owned: { dispose(): void }[] = [];

  /** `model` is the footballer in the kit of the team. */
  constructor(
    private readonly characterId: string,
    model: Object3D,
    skeleton: SkeletonDefinition,
  ) {
    super();
    const instance = clone(model);
    this.add(instance);
    instance.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      this.owned.push(object);
      object.castShadow = true;
      object.customDepthMaterial = SHADOW;
      // Skinned bounds stay at the T-pose, so culling would hide a player who moved away from the origin.
      object.frustumCulled = false;
      if (object instanceof SkinnedMesh) this.owned.push(object.skeleton);
    });
    this.binding = new SkeletonBinding(instance, skeleton);
  }

  update({ characters }: SimulationSnapshot): void {
    const character = characters.find(({ id }) => id === this.characterId);
    if (character) this.binding.apply(character.parts);
  }

  override dispose(): void {
    super.dispose();
    this.owned.forEach((resource) => resource.dispose());
  }
}

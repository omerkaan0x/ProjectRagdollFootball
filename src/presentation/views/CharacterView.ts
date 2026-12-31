import { Color, Group, Mesh, SkinnedMesh, type MeshStandardMaterial, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { SkeletonDefinition } from '../../simulation/ragdoll/SkeletonDefinition';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import { SkeletonBinding } from './SkeletonBinding';
import type { PlayerView } from './SquadView';

export interface KitColours {
  readonly primary: number;
  readonly accent: number;
}

/** The visible footballer. */
export class CharacterView extends Group implements PlayerView {
  private readonly binding: SkeletonBinding;
  /** Everything else is shared with the other players. */
  private readonly owned: { dispose(): void }[] = [];

  constructor(
    private readonly characterId: string,
    model: Object3D,
    skeleton: SkeletonDefinition,
    kit?: KitColours,
  ) {
    super();
    const instance = clone(model);
    this.add(instance);
    instance.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      this.owned.push(object);
      object.castShadow = true;
      // Skinned bounds stay at the T-pose, so culling would hide a player who moved away from the origin.
      object.frustumCulled = false;
      if (object instanceof SkinnedMesh) this.owned.push(object.skeleton);
      if (kit) this.wear(kit, object);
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

  private wear({ primary, accent }: KitColours, mesh: Mesh): void {
    const material = mesh.material as MeshStandardMaterial;
    const colour = { KitPrimary: primary, KitAccent: accent }[material.name];
    if (colour === undefined) return;
    const copy = material.clone();
    copy.color = new Color(colour);
    mesh.material = copy;
    this.owned.push(copy);
  }
}

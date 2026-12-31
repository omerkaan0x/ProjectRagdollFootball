import {
  BoxGeometry,
  CapsuleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import type { Shape } from '../../simulation/physics/Shape';
import { PART_NAMES, type SkeletonDefinition } from '../../simulation/ragdoll/SkeletonDefinition';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { PlayerView } from './SquadView';

/** Shows the physics bodies of one player for debugging. */
export class ColliderView extends Group implements PlayerView {
  private readonly meshes: readonly Mesh[];
  private readonly material = new MeshBasicMaterial({
    color: 0xffe14d,
    wireframe: true,
    depthTest: false,
    transparent: true,
  });

  constructor(
    private readonly characterId: string,
    skeleton: SkeletonDefinition,
  ) {
    super();
    this.meshes = PART_NAMES.map((name) => {
      const { collider } = skeleton.parts[name];
      const mesh = new Mesh(createGeometry(collider.shape), this.material);
      mesh.position.copy(collider.offset);
      mesh.quaternion.copy(collider.rotation);
      const body = new Group();
      body.add(mesh);
      this.add(body);
      return mesh;
    });
  }

  update({ characters }: SimulationSnapshot): void {
    const character = characters.find(({ id }) => id === this.characterId);
    character?.parts.forEach(({ position, rotation }, index) => {
      const body = this.children[index]!;
      body.position.copy(position);
      body.quaternion.copy(rotation);
    });
  }

  override dispose(): void {
    super.dispose();
    this.meshes.forEach((mesh) => {
      mesh.dispose();
      mesh.geometry.dispose();
    });
    this.material.dispose();
  }
}

const createGeometry = (shape: Shape): BufferGeometry => {
  switch (shape.kind) {
    case 'box':
      return new BoxGeometry(shape.halfExtents.x * 2, shape.halfExtents.y * 2, shape.halfExtents.z * 2);
    case 'capsule':
      return new CapsuleGeometry(shape.radius, shape.halfHeight * 2, 4, 10);
    case 'sphere':
      return new SphereGeometry(shape.radius, 12, 8);
  }
};

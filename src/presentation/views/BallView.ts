import { IcosahedronGeometry, Mesh, MeshLambertMaterial, SphereGeometry, Vector3 } from 'three';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { SnapshotView } from '../SnapshotView';
import { paintTexture } from './textures';

const PATCH_SIZE = 0.93;

/** White ball with the twelve dark patches of a classic football, so that spin is easy to see. */
export class BallView extends Mesh implements SnapshotView {
  constructor(radius: number) {
    super(new SphereGeometry(radius, 32, 20), new MeshLambertMaterial({ map: createBallTexture() }));
    this.castShadow = true;
    // On the grass until the match says where it is.
    this.position.y = radius;
  }

  update({ ball }: SimulationSnapshot): void {
    this.position.copy(ball.position);
    this.quaternion.copy(ball.rotation);
  }
}

const createBallTexture = () => {
  const patches = uniqueVertices(new IcosahedronGeometry(1));
  return paintTexture(512, 256, (context, width, height) => {
    const image = context.createImageData(width, height);
    const direction = new Vector3();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        direction.setFromSphericalCoords(1, ((y + 0.5) / height) * Math.PI, ((x + 0.5) / width) * Math.PI * 2 + Math.PI / 2);
        const isPatch = patches.some((patch) => patch.dot(direction) > PATCH_SIZE);
        image.data.set(isPatch ? [35, 38, 45, 255] : [246, 246, 242, 255], (y * width + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
  });
};

const uniqueVertices = (geometry: IcosahedronGeometry): Vector3[] => {
  const positions = geometry.getAttribute('position');
  const unique: Vector3[] = [];
  for (let i = 0; i < positions.count; i++) {
    const vertex = new Vector3().fromBufferAttribute(positions, i).normalize();
    if (!unique.some((other) => other.distanceTo(vertex) < 0.01)) unique.push(vertex);
  }
  return unique;
};

import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  type Material,
} from 'three';
import type { GoalTuning, PitchTuning } from '../../config/PitchTuning';
import { createNetTexture, paintTexture } from './textures';

const PIXELS_PER_METRE = 40;
const LINE_WIDTH = 0.1;
const STRIPE_COUNT = 12;
const NET_CELL = 0.16;

/** Grass, lines, boards and goals. Built from the same numbers as the colliders. */
export class PitchView extends Group {
  constructor(pitch: PitchTuning) {
    super();
    this.add(this.createSurroundings(), this.createGrass(pitch));
    this.addBoards(pitch);
    for (const sign of [-1, 1]) {
      const goal = createGoal(pitch.goal);
      goal.position.z = (sign * pitch.length) / 2;
      if (sign < 0) goal.rotation.y = Math.PI;
      this.add(goal);
    }
  }

  private createSurroundings(): Mesh {
    const ground = new Mesh(new PlaneGeometry(260, 260), new MeshLambertMaterial({ color: 0x4d8a45 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    return ground;
  }

  private createGrass({ length, width, margin, goal }: PitchTuning): Mesh {
    const totalWidth = width + margin * 2;
    const totalLength = length + margin * 2;
    const texture = paintTexture(totalWidth * PIXELS_PER_METRE, totalLength * PIXELS_PER_METRE, (context, w, h) => {
      for (let i = 0; i < STRIPE_COUNT; i++) {
        context.fillStyle = i % 2 ? '#58a34c' : '#4f9945';
        context.fillRect(0, (i * h) / STRIPE_COUNT, w, h / STRIPE_COUNT + 1);
      }
      context.scale(PIXELS_PER_METRE, PIXELS_PER_METRE);
      context.translate(totalWidth / 2, totalLength / 2);
      context.strokeStyle = context.fillStyle = '#f2f7ee';
      context.lineWidth = LINE_WIDTH;
      context.strokeRect(-width / 2, -length / 2, width, length);
      context.beginPath();
      context.moveTo(-width / 2, 0);
      context.lineTo(width / 2, 0);
      context.moveTo(3, 0);
      context.arc(0, 0, 3, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(0, 0, 0.16, 0, Math.PI * 2);
      context.fill();
      const boxWidth = goal.width + 5;
      const boxDepth = 5;
      context.strokeRect(-boxWidth / 2, -length / 2, boxWidth, boxDepth);
      context.strokeRect(-boxWidth / 2, length / 2 - boxDepth, boxWidth, boxDepth);
    });
    const grass = new Mesh(new PlaneGeometry(totalWidth, totalLength), new MeshLambertMaterial({ map: texture }));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    return grass;
  }

  private addBoards({ length, width, margin, boardHeight }: PitchTuning): void {
    const thickness = 0.15;
    const halfWidth = width / 2 + margin + thickness / 2;
    const halfLength = length / 2 + margin + thickness / 2;
    const material = new MeshLambertMaterial({ color: 0x23456f });
    for (const sign of [-1, 1]) {
      const side = box(thickness, boardHeight, halfLength * 2 + thickness, material);
      side.position.set(sign * halfWidth, boardHeight / 2, 0);
      const end = box(halfWidth * 2 + thickness, boardHeight, thickness, material);
      end.position.set(0, boardHeight / 2, sign * halfLength);
      this.add(side, end);
    }
  }
}

/** Opens towards -Z, with its line at z = 0. */
const createGoal = ({ width, height, depth, postRadius }: GoalTuning): Group => {
  const goal = new Group();
  const metal = new MeshLambertMaterial({ color: 0xffffff });
  const postX = width / 2 + postRadius;
  for (const side of [-1, 1]) {
    const post = new Mesh(new CylinderGeometry(postRadius, postRadius, height + postRadius * 2, 12), metal);
    post.position.set(side * postX, height / 2 + postRadius, 0);
    const sideNet = net(depth, height);
    sideNet.rotation.y = Math.PI / 2;
    sideNet.position.set(side * postX, height / 2, depth / 2);
    goal.add(post, sideNet);
  }
  const bar = new Mesh(new CylinderGeometry(postRadius, postRadius, width + postRadius * 4, 12), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = height + postRadius;
  const back = net(width, height);
  back.position.set(0, height / 2, depth);
  const roof = net(width, depth);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(0, height, depth / 2);
  goal.add(bar, back, roof);
  goal.traverse((object) => (object.castShadow = object instanceof Mesh && object.material === metal));
  return goal;
};

const net = (width: number, height: number): Mesh =>
  new Mesh(
    new PlaneGeometry(width, height),
    new MeshLambertMaterial({
      map: createNetTexture(width / NET_CELL, height / NET_CELL),
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
    }),
  );

const box = (x: number, y: number, z: number, material: Material): Mesh => {
  const mesh = new Mesh(new BoxGeometry(x, y, z), material);
  mesh.receiveShadow = true;
  return mesh;
};

import type { GoalTuning, PitchTuning } from '../../config/PitchTuning';
import { IDENTITY, rotationZ, vec3, type Quat, type Vec3 } from '../../shared/math';
import type { PhysicsWorld, SurfaceMaterial } from '../physics/PhysicsWorld';

const GRASS: SurfaceMaterial = { friction: 0.8, restitution: 0.1 };
const BOARD: SurfaceMaterial = { friction: 0.3, restitution: 0.5 };
const METAL: SurfaceMaterial = { friction: 0.2, restitution: 0.65 };
const NET: SurfaceMaterial = { friction: 0.9, restitution: 0 };

const WALL_THICKNESS = 0.5;
const NET_THICKNESS = 0.03;

/** Creates the colliders of the ground, the surrounding walls and both goals. */
export const buildPitch = (world: PhysicsWorld, pitch: PitchTuning): void => {
  const halfWidth = pitch.width / 2 + pitch.margin;
  const halfLength = pitch.length / 2 + pitch.margin;
  addBox(world, GRASS, vec3(0, -0.5, 0), vec3(halfWidth + 5, 0.5, halfLength + 5));

  const halfHeight = pitch.fenceHeight / 2;
  for (const sign of [-1, 1]) {
    addBox(
      world,
      BOARD,
      vec3(sign * (halfWidth + WALL_THICKNESS), halfHeight, 0),
      vec3(WALL_THICKNESS, halfHeight, halfLength + 1),
    );
    addBox(
      world,
      BOARD,
      vec3(0, halfHeight, sign * (halfLength + WALL_THICKNESS)),
      vec3(halfWidth + 1, halfHeight, WALL_THICKNESS),
    );
    addGoal(world, pitch.goal, sign, pitch.length / 2);
  }
};

const addGoal = (world: PhysicsWorld, goal: GoalTuning, sign: number, line: number): void => {
  const { width, height, depth, postRadius } = goal;
  const postX = width / 2 + postRadius;
  for (const side of [-1, 1]) {
    addPost(world, vec3(side * postX, height / 2, sign * line), height, postRadius, IDENTITY);
    addBox(
      world,
      NET,
      vec3(side * postX, height / 2, sign * (line + depth / 2)),
      vec3(NET_THICKNESS, height / 2, depth / 2),
    );
  }
  addPost(world, vec3(0, height + postRadius, sign * line), width + postRadius * 4, postRadius, rotationZ(Math.PI / 2));
  addBox(world, NET, vec3(0, height / 2, sign * (line + depth)), vec3(width / 2, height / 2, NET_THICKNESS));
  addBox(world, NET, vec3(0, height, sign * (line + depth / 2)), vec3(width / 2, NET_THICKNESS, depth / 2));
};

const addPost = (world: PhysicsWorld, position: Vec3, size: number, radius: number, rotation: Quat): void =>
  world.createStaticBody({
    ...METAL,
    position,
    rotation,
    shape: { kind: 'capsule', halfHeight: size / 2 - radius, radius },
  });

const addBox = (world: PhysicsWorld, material: SurfaceMaterial, position: Vec3, halfExtents: Vec3): void =>
  world.createStaticBody({ ...material, position, rotation: IDENTITY, shape: { kind: 'box', halfExtents } });

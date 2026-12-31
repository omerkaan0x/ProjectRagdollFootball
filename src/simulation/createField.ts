import type { GameConfig } from '../config/GameConfig';
import { Football } from './ball/Football';
import { JoltPhysicsWorld } from './physics/jolt/JoltPhysicsWorld';
import { loadJolt } from './physics/jolt/JoltModule';
import type { PhysicsWorld } from './physics/PhysicsWorld';
import { buildPitch } from './pitch/buildPitch';

export interface Field {
  readonly world: PhysicsWorld;
  readonly ball: Football;
}

/** A pitch with a ball and no players. The only place that picks the physics engine. */
export const createField = async (config: GameConfig): Promise<Field> => {
  const world = new JoltPhysicsWorld(await loadJolt(), config.physics, config.ragdoll.drive);
  buildPitch(world, config.pitch);
  return { world, ball: new Football(world, config.ball) };
};

import type { GameConfig } from '../config/GameConfig';
import { createFootballCharacter, type CharacterSpawn } from './character/createFootballCharacter';
import { createField } from './createField';
import { MatchSimulation } from './MatchSimulation';
import { GoalDetector } from './pitch/GoalDetector';

/** Composition root of a complete match. */
export const createMatch = async (
  config: GameConfig,
  lineup: readonly CharacterSpawn[] = [],
): Promise<MatchSimulation> => {
  const { world, ball } = await createField(config);
  const match = new MatchSimulation(
    world,
    ball,
    (spawn) => createFootballCharacter(world, config, spawn),
    new GoalDetector(config.pitch, config.ball.radius),
    1 / config.physics.tickRate,
  );
  lineup.forEach((spawn) => match.addCharacter(spawn));
  return match;
};

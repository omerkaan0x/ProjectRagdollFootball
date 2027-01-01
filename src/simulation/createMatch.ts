import type { GameConfig } from '../config/GameConfig';
import { createFootballCharacter, type CharacterSpawn } from './character/createFootballCharacter';
import { createField } from './createField';
import { MatchSimulation } from './MatchSimulation';
import { GoalDetector } from './pitch/GoalDetector';
import { CrashRule } from './rules/CrashRule';
import { SlideTackleRule } from './rules/SlideTackleRule';
import { SqueezeRule } from './rules/SqueezeRule';
import { TackleRule } from './rules/TackleRule';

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
    [
      new CrashRule(config.ragdoll.balance),
      new SqueezeRule(config.ragdoll.balance, config.pitch),
      new SlideTackleRule(config.slide),
      new TackleRule(config.defence.tackle),
    ],
    1 / config.physics.tickRate,
  );
  lineup.forEach((spawn) => match.addCharacter(spawn));
  return match;
};

import type { GameConfig } from '../config/GameConfig';
import { createFootballCharacter, type CharacterSpawn } from './character/createFootballCharacter';
import { createField } from './createField';
import { MatchSimulation } from './MatchSimulation';
import { GoalDetector } from './pitch/GoalDetector';
import { startingPlace, type PlacePicker } from './pitch/startingPlace';
import { CrashRule } from './rules/CrashRule';
import { PossessionRule } from './rules/PossessionRule';
import { SlideTackleRule } from './rules/SlideTackleRule';
import { SqueezeRule } from './rules/SqueezeRule';
import { TackleRule } from './rules/TackleRule';

/** Composition root of a complete match. `placeAtKickOff`: where everybody goes after a goal. */
export const createMatch = async (
  config: GameConfig,
  lineup: readonly CharacterSpawn[] = [],
  placeAtKickOff: PlacePicker = startingPlace,
): Promise<MatchSimulation> => {
  const { world, ball } = await createField(config);
  const possession = new PossessionRule(config.possession, ball.body);
  const match = new MatchSimulation(
    world,
    ball,
    possession,
    (spawn) => createFootballCharacter(world, config, spawn),
    new GoalDetector(config.pitch, config.ball.radius),
    [
      new CrashRule(config.ragdoll.balance),
      new SqueezeRule(config.ragdoll.balance, config.pitch),
      new SlideTackleRule(config.slide),
      new TackleRule(config.defence.tackle),
      possession,
    ],
    placeAtKickOff,
    1 / config.physics.tickRate,
  );
  lineup.forEach((spawn) => match.addCharacter(spawn));
  return match;
};

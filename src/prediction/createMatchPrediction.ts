import type { GameConfig } from '../config/GameConfig';
import type { PredictionTuning } from '../config/PredictionTuning';
import { createField } from '../simulation/createField';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import { Foresight } from './Foresight';
import { MatchPrediction } from './MatchPrediction';
import { PredictedWorld } from './PredictedWorld';

export const createMatchPrediction = async (
  config: GameConfig,
  tuning: PredictionTuning,
): Promise<MatchPrediction> => {
  // Whether somebody knocks the player over is up to the server: here the other bodies are slightly out of date.
  const balance = { ...config.ragdoll.balance, knockdownImpact: Infinity, runningKnockdownImpact: Infinity, maxTilt: 180 };
  const careful: GameConfig = { ...config, ragdoll: { ...config.ragdoll, balance } };
  const world = new PredictedWorld(await createField(careful), careful, footballerSkeleton, tuning.bodyRange);
  return new MatchPrediction(tuning, world, new Foresight(world.dt, footballerSkeleton));
};

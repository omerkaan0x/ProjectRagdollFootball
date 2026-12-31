import { createDribbleTuning, type DribbleTuning } from './DribbleTuning';
import { createJumpTuning, type JumpTuning } from './JumpTuning';
import { createKickTuning, type KickTuning } from './KickTuning';
import { createLocomotionTuning, type LocomotionTuning } from './LocomotionTuning';
import { createPhysicsTuning, type PhysicsTuning } from './PhysicsTuning';
import { createBallTuning, createPitchTuning, type BallTuning, type PitchTuning } from './PitchTuning';
import { createRagdollTuning, type RagdollTuning } from './RagdollTuning';

/** All gameplay numbers. Each system receives only the section it needs. */
export interface GameConfig {
  readonly physics: PhysicsTuning;
  readonly ragdoll: RagdollTuning;
  readonly locomotion: LocomotionTuning;
  readonly jump: JumpTuning;
  readonly kick: KickTuning;
  readonly dribble: DribbleTuning;
  readonly ball: BallTuning;
  readonly pitch: PitchTuning;
}

export const createGameConfig = (): GameConfig => ({
  physics: createPhysicsTuning(),
  ragdoll: createRagdollTuning(),
  locomotion: createLocomotionTuning(),
  jump: createJumpTuning(),
  kick: createKickTuning(),
  dribble: createDribbleTuning(),
  ball: createBallTuning(),
  pitch: createPitchTuning(),
});

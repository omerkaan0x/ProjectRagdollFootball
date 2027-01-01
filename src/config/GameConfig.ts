import { createAcrobaticsTuning, type AcrobaticsTuning } from './AcrobaticsTuning';
import { createDribbleTuning, type DribbleTuning } from './DribbleTuning';
import { createJumpTuning, type JumpTuning } from './JumpTuning';
import { createKickTuning, type KickTuning } from './KickTuning';
import { createLocomotionTuning, type LocomotionTuning } from './LocomotionTuning';
import { createPhysicsTuning, type PhysicsTuning } from './PhysicsTuning';
import { createBallTuning, createPitchTuning, type BallTuning, type PitchTuning } from './PitchTuning';
import { createRagdollTuning, type RagdollTuning } from './RagdollTuning';
import { createSlideTuning, type SlideTuning } from './SlideTuning';

/** All gameplay numbers. Each system receives only the section it needs. */
export interface GameConfig {
  readonly physics: PhysicsTuning;
  readonly ragdoll: RagdollTuning;
  readonly locomotion: LocomotionTuning;
  readonly jump: JumpTuning;
  readonly slide: SlideTuning;
  readonly kick: KickTuning;
  readonly acrobatics: AcrobaticsTuning;
  readonly dribble: DribbleTuning;
  readonly ball: BallTuning;
  readonly pitch: PitchTuning;
}

export const createGameConfig = (): GameConfig => ({
  physics: createPhysicsTuning(),
  ragdoll: createRagdollTuning(),
  locomotion: createLocomotionTuning(),
  jump: createJumpTuning(),
  slide: createSlideTuning(),
  kick: createKickTuning(),
  acrobatics: createAcrobaticsTuning(),
  dribble: createDribbleTuning(),
  ball: createBallTuning(),
  pitch: createPitchTuning(),
});

import { createAcrobaticsTuning, type AcrobaticsTuning } from './AcrobaticsTuning';
import { createDefenceTuning, type DefenceTuning } from './DefenceTuning';
import { createDribbleTuning, type DribbleTuning } from './DribbleTuning';
import { createEmoteTuning, type EmoteTuning } from './EmoteTuning';
import { createJuggleTuning, type JuggleTuning } from './JuggleTuning';
import { createJumpTuning, type JumpTuning } from './JumpTuning';
import { createKickTuning, type KickTuning } from './KickTuning';
import { createLocomotionTuning, type LocomotionTuning } from './LocomotionTuning';
import { createPhysicsTuning, type PhysicsTuning } from './PhysicsTuning';
import { createBallTuning, createPitchTuning, type BallTuning, type PitchTuning } from './PitchTuning';
import { createPossessionTuning, type PossessionTuning } from './PossessionTuning';
import { createRagdollTuning, type RagdollTuning } from './RagdollTuning';
import { createSkillTuning, type SkillTuning } from './SkillTuning';
import { createSlideTuning, type SlideTuning } from './SlideTuning';

/** All gameplay numbers. Each system receives only the section it needs. */
export interface GameConfig {
  readonly physics: PhysicsTuning;
  readonly ragdoll: RagdollTuning;
  readonly locomotion: LocomotionTuning;
  readonly jump: JumpTuning;
  readonly slide: SlideTuning;
  readonly kick: KickTuning;
  readonly juggle: JuggleTuning;
  readonly defence: DefenceTuning;
  readonly possession: PossessionTuning;
  readonly skill: SkillTuning;
  readonly acrobatics: AcrobaticsTuning;
  readonly emotes: EmoteTuning;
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
  juggle: createJuggleTuning(),
  defence: createDefenceTuning(),
  possession: createPossessionTuning(),
  skill: createSkillTuning(),
  acrobatics: createAcrobaticsTuning(),
  emotes: createEmoteTuning(),
  dribble: createDribbleTuning(),
  ball: createBallTuning(),
  pitch: createPitchTuning(),
});

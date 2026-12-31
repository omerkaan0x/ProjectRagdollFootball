export interface JumpTuning {
  /** Metres the body rises after the feet leave the ground. */
  height: number;
  /** Seconds of bending the knees before the push. Longer looks heavier but reacts later. */
  crouchTime: number;
  /** Seconds over which the legs push off. Shorter is snappier. */
  pushTime: number;
  landTime: number;
  /** How far the pelvis dips before the push and after the landing, in metres. */
  crouchDepth: number;
  /** Seconds in the air after which the player gives up and falls, e.g. when stuck on top of someone. */
  maxAirTime: number;
}

export const createJumpTuning = (): JumpTuning => ({
  height: 0.5,
  crouchTime: 0.06,
  pushTime: 0.1,
  landTime: 0.18,
  crouchDepth: 0.12,
  maxAirTime: 1.6,
});

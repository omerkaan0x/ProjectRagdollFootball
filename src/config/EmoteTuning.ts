export interface WormTuning {
  /** Seconds from standing to the first dive onto the chest. */
  readonly dropTime: number;
  /** Seconds that one wave needs to run through the body. */
  readonly waveTime: number;
}

export interface BackflipTuning {
  /** Seconds of bending the knees before the jump, and of catching the landing. */
  readonly crouchTime: number;
  readonly landTime: number;
  /** Metres that the body rises. Higher also leaves more time to turn. */
  readonly height: number;
  /** m/s backwards. */
  readonly drift: number;
}

export interface RopePullTuning {
  /** Seconds from one pull to the next. */
  readonly beatTime: number;
  /** Metres that the hips come forward with each pull. */
  readonly hipShift: number;
}

export interface ShadowBoxingTuning {
  /** 1 = as fast as a boxer who warms up. */
  readonly tempo: number;
}

/** Moves that are only for fun. */
export interface EmoteTuning {
  readonly worm: WormTuning;
  readonly backflip: BackflipTuning;
  readonly ropePull: RopePullTuning;
  readonly shadowBoxing: ShadowBoxingTuning;
}

export const createEmoteTuning = (): EmoteTuning => ({
  worm: { dropTime: 0.5, waveTime: 0.7 },
  backflip: { crouchTime: 0.3, landTime: 0.4, height: 0.8, drift: 0.5 },
  ropePull: { beatTime: 0.8, hipShift: 0.14 },
  shadowBoxing: { tempo: 1 },
});

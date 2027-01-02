/** How the own player reacts at once although the server decides. */
export interface PredictionTuning {
  /** Off: the own player is shown like the others, only after the server has answered. */
  enabled: boolean;
  /** Seconds a new prediction runs unseen, until the body stands properly. */
  readonly settleTime: number;
  /** Seconds in which the pose changes between the prediction and the server's version. */
  readonly fadeTime: number;
  /** Seconds in which the picture of the own player and of the ball glides to its new place after every correction. */
  readonly glideTime: number;
  /** The same for the other players when they run differently than expected. */
  readonly otherGlideTime: number;

  /** Metres. Smaller differences to the server are left alone. */
  readonly tolerance: number;
  /** Seconds in which most of a difference is made up. */
  readonly correctionTime: number;
  /** m/s at which the player is moved to where the server says, at most. */
  readonly maxCorrectionSpeed: number;
  /** Strides per second by which the legs may move faster or slower to get back in step with the server. */
  readonly maxStrideCorrection: number;
  /** Metres. A larger difference is made up at once. */
  readonly maxError: number;
  /** Seconds in which prediction and server may disagree about falling and standing. */
  readonly maxDisagreement: number;

  /** Metres between player and ball within which the player can control it. */
  readonly ballReach: number;
  /** Commands that the server may need more or less than the prediction until the foot meets the ball. */
  readonly contactGrace: number;
  /** The same for a strike. Much fewer, because the server is told at which command the ball was met. */
  readonly strikeGrace: number;
  /** Seconds after which the server's ball wins, even if the player still has the predicted one. */
  readonly maxBallDoubt: number;
  /** Metres. Two balls that are closer to each other are left alone: then only the feet move the predicted one. */
  readonly ballTolerance: number;
  /** Seconds in which most of a larger difference between the two balls is made up while the player has both of them. */
  readonly ballSyncTime: number;
  /** Metres from which such a difference is made up at once. */
  readonly maxBallOffset: number;
  /** m/s by which the two balls differ when a foot has met only one of them. Then the server's one counts at once. */
  readonly touchTolerance: number;

  /** Seconds to look ahead to see whether the ball gets away from the player, towards somebody else. */
  readonly slipTime: number;
  /** Metres between a shot and the place where somebody else stands from which four out of five do not get past. */
  readonly catchingReach: number;

  /** Other players closer than this (metres) are solid in the prediction. */
  readonly bodyRange: number;
}

export const createPredictionTuning = (): PredictionTuning => ({
  enabled: true,
  settleTime: 0.25,
  fadeTime: 0.15,
  glideTime: 0.35,
  otherGlideTime: 0.45,
  tolerance: 0.05,
  correctionTime: 0.1,
  maxCorrectionSpeed: 6,
  maxStrideCorrection: 0.5,
  maxError: 1.5,
  maxDisagreement: 0.12,
  ballReach: 1.7,
  contactGrace: 8,
  strikeGrace: 3,
  maxBallDoubt: 0.3,
  ballTolerance: 0.05,
  ballSyncTime: 0.15,
  maxBallOffset: 0.5,
  touchTolerance: 2,
  slipTime: 0.2,
  catchingReach: 0.45,
  bodyRange: 3.5,
});

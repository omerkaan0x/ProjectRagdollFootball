/** How the own player reacts at once although the server decides. */
export interface PredictionTuning {
  /** Off: the own player is shown like the others, only after the server has answered. */
  enabled: boolean;
  /** Seconds a new prediction runs unseen, until the body stands properly. */
  readonly settleTime: number;
  /** Seconds in which the picture changes between the prediction and the server's version. */
  readonly fadeTime: number;

  /** Metres. Smaller differences to the server are left alone. */
  readonly tolerance: number;
  /** Seconds in which most of a difference is made up. */
  readonly correctionTime: number;
  /** m/s at which the player is moved to where the server says, at most. */
  readonly maxCorrectionSpeed: number;
  /** Metres. With a larger difference the prediction starts again. */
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
  /** Seconds in which the picture changes between the predicted ball and the server's. */
  readonly ballFadeTime: number;
  /** Seconds in which a corrected ball glides to its new place on the screen. */
  readonly ballGlideTime: number;

  /** Other players closer than this (metres) are solid in the prediction. */
  readonly bodyRange: number;
}

export const createPredictionTuning = (): PredictionTuning => ({
  enabled: true,
  settleTime: 0.4,
  fadeTime: 0.15,
  tolerance: 0.05,
  correctionTime: 0.3,
  maxCorrectionSpeed: 6,
  maxError: 3,
  maxDisagreement: 0.12,
  ballReach: 1.7,
  contactGrace: 8,
  strikeGrace: 3,
  maxBallDoubt: 0.3,
  ballFadeTime: 0.25,
  ballGlideTime: 0.12,
  bodyRange: 3.5,
});

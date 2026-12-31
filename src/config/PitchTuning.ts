export interface GoalTuning {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly postRadius: number;
}

/** The pitch is centred on the origin. Goals are at the +Z and -Z ends. */
export interface PitchTuning {
  readonly length: number;
  readonly width: number;
  /** Free space between the lines and the boards. */
  readonly margin: number;
  readonly boardHeight: number;
  /** Invisible wall above the boards that keeps the ball in play. */
  readonly fenceHeight: number;
  readonly goal: GoalTuning;
}

export interface BallTuning {
  readonly radius: number;
  readonly mass: number;
  readonly friction: number;
  readonly restitution: number;
  readonly linearDamping: number;
  readonly angularDamping: number;
  /** m/s² by which the grass slows a rolling ball. */
  grassDrag: number;
  /** Scales the curve caused by spin. */
  magnus: number;
}

export const createPitchTuning = (): PitchTuning => ({
  length: 40,
  width: 24,
  margin: 2.5,
  boardHeight: 1,
  fenceHeight: 9,
  goal: { width: 5, height: 2.2, depth: 1.5, postRadius: 0.06 },
});

export const createBallTuning = (): BallTuning => ({
  radius: 0.14,
  mass: 0.45,
  friction: 0.6,
  restitution: 0.55,
  linearDamping: 0.12,
  angularDamping: 0.6,
  grassDrag: 1.6,
  magnus: 0.0026,
});

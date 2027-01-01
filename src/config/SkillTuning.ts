/** Seconds are counted from the moment in which the ball is in the right place to begin. */
export interface RouletteTuning {
  /** The first sole stops the ball, the other one takes it along. */
  readonly firstTouch: number;
  readonly secondTouch: number;
  /** When the body begins to turn and when it faces forwards again. */
  readonly turnFrom: number;
  readonly turnTo: number;
  readonly duration: number;
  /** m/s while spinning, and how fast a sprint may still be. */
  readonly minPace: number;
  maxPace: number;
}

export interface RainbowTuning {
  /** One sole drags the ball back between the legs, then the other heel flicks it up. */
  readonly dragTouch: number;
  readonly heelTouch: number;
  readonly duration: number;
  /** Seconds from the heel until the ball comes down in front of the player. Longer is higher. */
  airTime: number;
  readonly minPace: number;
  maxPace: number;
  /** m/s by which the player pushes forward under the rising ball. */
  readonly burst: number;
}

export interface SkillTuning {
  /** Seconds for which a skill waits for the ball to be in the right place. */
  patience: number;
  /** Radians per second by which the player can still steer. */
  readonly steering: number;
  readonly roulette: RouletteTuning;
  readonly rainbow: RainbowTuning;
}

export const createSkillTuning = (): SkillTuning => ({
  patience: 0.7,
  steering: 2.5,
  roulette: {
    firstTouch: 0.14,
    secondTouch: 0.45,
    turnFrom: 0.04,
    turnTo: 0.74,
    duration: 0.78,
    minPace: 1.8,
    maxPace: 3.8,
  },
  rainbow: {
    dragTouch: 0.13,
    heelTouch: 0.46,
    duration: 0.72,
    airTime: 1.4,
    minPace: 1.4,
    maxPace: 3.6,
    burst: 1.4,
  },
});

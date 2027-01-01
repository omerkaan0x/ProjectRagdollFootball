/** The low, wide stance in which a defender faces the ball. */
export interface StanceTuning {
  /** m/s while shuffling, and with the sprint key held. */
  speed: number;
  sprintSpeed: number;
  /** m/s². Short steps change direction faster than a run. */
  acceleration: number;
  /** Metres by which the pelvis sinks and by which each foot stands further out. */
  crouch: number;
  readonly width: number;
  /** Degrees by which the body leans forward. */
  readonly lean: number;
  /** How many steps more than usual the player takes for the same way. */
  readonly quickness: number;
  /** Seconds from standing upright to the full stance. */
  readonly settleTime: number;
}

/** Putting a foot out to take the ball off somebody. */
export interface TackleTuning {
  /** m/s with which the ball leaves the foot. */
  speed: number;
  /** Degrees between the way the ball goes and the way it came, because that is where the opponent is. */
  readonly clearance: number;
  /** Opponents within this distance, in metres, lose the ball. */
  readonly range: number;
  /** Seconds in which they cannot take it back. */
  lossTime: number;
  /** How much of their balance they lose: 1 would make them fall. */
  shock: number;
}

export interface DefenceTuning {
  readonly stance: StanceTuning;
  readonly tackle: TackleTuning;
}

export const createDefenceTuning = (): DefenceTuning => ({
  stance: {
    speed: 3,
    sprintSpeed: 4.4,
    acceleration: 20,
    crouch: 0.15,
    width: 0.13,
    lean: 15,
    quickness: 1.7,
    settleTime: 0.18,
  },
  tackle: {
    speed: 4.8,
    clearance: 60,
    range: 2.6,
    lossTime: 0.8,
    shock: 0.35,
  },
});

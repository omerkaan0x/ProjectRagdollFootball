/** Strikes for which the player leaves the ground, like the bicycle kick. */
export interface AcrobaticsTuning {
  /** Seconds in which the player cannot have landed yet, and after which the move ends in any case. */
  readonly minFlightTime: number;
  readonly maxFlightTime: number;
  /** Height of the pelvis in metres that counts as landed. */
  readonly landingHeight: number;
  /** Seconds on the ground before the player starts to get up. */
  restTime: number;
  /** Muscle strength during the landing: 0 is fully limp. */
  landingStrength: number;
}

export const createAcrobaticsTuning = (): AcrobaticsTuning => ({
  minFlightTime: 0.25,
  maxFlightTime: 1.6,
  landingHeight: 0.4,
  restTime: 0.3,
  landingStrength: 0.35,
});

/** Limits and springs of the invisible hand that helps the pelvis stay up. */
export interface PelvisDriveTuning {
  /** N, horizontal. Decides how fast a player accelerates and how easily they are pushed. */
  moveForce: number;
  heightForce: number;
  heightStiffness: number;
  heightDamping: number;
  /** N·m. Lower values make players easier to topple. */
  uprightTorque: number;
  uprightStiffness: number;
  uprightDamping: number;
}

export interface BalanceTuning {
  /**
   * Speed change (m/s) of the torso in a blow that knocks over a player who stands or walks. Two walkers who
   * meet head-on cause up to 3.7, brushing past somebody less than 1.
   */
  knockdownImpact: number;
  /** The same at a run, where the feet hardly touch the ground. Running straight into somebody causes 3 to 7. */
  runningKnockdownImpact: number;
  /** m/s up to which a player is as steady as when standing, and from which they count as running. */
  steadySpeed: number;
  runningSpeed: number;
  /** Smaller speed changes are ignored: they are normal running and jostling. */
  ignoredImpact: number;
  /** m/s from which running straight into another player knocks both over. */
  crashSpeed: number;
  /** Seconds a player can be stuck between two others, or between one and the boards, before falling. */
  squeezeTime: number;
  /** Balance regained per second, where 1 is full balance. */
  recoveryRate: number;
  /** Chest tilt from upright, in degrees, that counts as falling. */
  maxTilt: number;
  /** Seconds the tilt must last. */
  tiltTime: number;
  /** Strength left while staggering with almost no balance. */
  staggerStrength: number;
}

export interface FallTuning {
  /** Muscle strength while down: 0 is fully limp. */
  limpStrength: number;
  minDownTime: number;
  maxDownTime: number;
  /** Pelvis speed below which the player is considered at rest. */
  restSpeed: number;
  getUpTime: number;
  /** m/s added when diving on purpose. */
  diveSpeed: number;
  diveLift: number;
}

export interface RagdollTuning {
  drive: PelvisDriveTuning;
  balance: BalanceTuning;
  fall: FallTuning;
}

export const createRagdollTuning = (): RagdollTuning => ({
  drive: {
    moveForce: 1100,
    heightForce: 2600,
    heightStiffness: 26000,
    heightDamping: 2600,
    uprightTorque: 900,
    uprightStiffness: 3200,
    uprightDamping: 260,
  },
  balance: {
    knockdownImpact: 3.9,
    runningKnockdownImpact: 2.9,
    steadySpeed: 3,
    runningSpeed: 5,
    ignoredImpact: 1.9,
    crashSpeed: 4.5,
    squeezeTime: 0.35,
    recoveryRate: 1.4,
    maxTilt: 58,
    tiltTime: 0.2,
    staggerStrength: 0.35,
  },
  fall: {
    limpStrength: 0.06,
    minDownTime: 0.9,
    maxDownTime: 3.5,
    restSpeed: 0.6,
    getUpTime: 1.1,
    diveSpeed: 3.2,
    diveLift: 2.4,
  },
});

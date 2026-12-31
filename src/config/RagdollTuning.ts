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
  /** Speed change (m/s) within one tick that takes away all balance. */
  knockdownImpact: number;
  /** Smaller speed changes are ignored: they are normal running and turning. */
  ignoredImpact: number;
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
    knockdownImpact: 2.6,
    ignoredImpact: 0.7,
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

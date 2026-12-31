export interface KickTuning {
  /** Seconds of holding the button for a full-power shot. */
  chargeTime: number;
  strikeTime: number;
  /** Seconds after the strike in which the boot still counts: the leg trails its target slightly. */
  lateContactTime: number;
  recoverTime: number;
  minSpeed: number;
  maxSpeed: number;
  /** Degrees above the ground for a tap and for a full-power shot. */
  minLoft: number;
  maxLoft: number;
  /** Radians per second of side spin when steering sideways while shooting. */
  curlSpin: number;
  /** How close the boot must get to the surface of the ball. */
  contactDistance: number;
  /** Ball distance from the player at which the boot is guided towards it. */
  aimReach: number;
  /** 1 = the ball goes exactly where aimed, 0 = its earlier motion is fully kept. */
  aimAssist: number;
}

export const createKickTuning = (): KickTuning => ({
  chargeTime: 0.9,
  strikeTime: 0.2,
  lateContactTime: 0.1,
  recoverTime: 0.28,
  minSpeed: 8,
  maxSpeed: 27,
  minLoft: 3,
  maxLoft: 17,
  curlSpin: 45,
  contactDistance: 0.22,
  aimReach: 1.1,
  aimAssist: 0.92,
});

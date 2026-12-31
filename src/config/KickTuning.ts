/** How the ball leaves the boot after a tap (`min`) and after charging to full power (`max`). */
export interface LaunchTuning {
  minSpeed: number;
  maxSpeed: number;
  /** Degrees above the ground. */
  minLoft: number;
  maxLoft: number;
}

export interface KickTuning {
  /** Seconds of holding the button for a full-power kick. */
  chargeTime: number;
  strikeTime: number;
  /** Seconds after the strike in which the boot still counts: the leg trails its target slightly. */
  lateContactTime: number;
  recoverTime: number;
  readonly shot: LaunchTuning;
  /** High through the air: a tap chips the ball over somebody close, a charged one crosses the pitch. */
  readonly lob: LaunchTuning;
  /** Radians per second of side spin when steering sideways while kicking. */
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
  shot: { minSpeed: 8, maxSpeed: 27, minLoft: 3, maxLoft: 17 },
  lob: { minSpeed: 10.4, maxSpeed: 17.5, minLoft: 43, maxLoft: 42 },
  curlSpin: 45,
  contactDistance: 0.22,
  aimReach: 1.1,
  aimAssist: 0.92,
});

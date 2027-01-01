/** How the ball leaves the body after a tap (`min`) and after charging to full power (`max`). */
export interface LaunchTuning {
  minSpeed: number;
  maxSpeed: number;
  /** Degrees above the ground. */
  minLoft: number;
  maxLoft: number;
}

export interface FootLaunchTuning {
  readonly shot: LaunchTuning;
  /** High through the air: a tap chips the ball over somebody close, a charged one crosses the pitch. */
  readonly lob: LaunchTuning;
}

export interface KickTuning {
  /** Seconds of holding the button for full power. */
  chargeTime: number;
  /** Seconds ahead for which a released button waits for the ball to come within reach. */
  patience: number;
  /** A ball on the grass. */
  readonly ground: FootLaunchTuning;
  /** A ball in the air at knee to hip height. */
  readonly volley: FootLaunchTuning;
  /** A ball above the head. */
  readonly bicycle: FootLaunchTuning;
  readonly header: LaunchTuning;
  /** Radians per second of side spin when steering sideways while kicking. */
  curlSpin: number;
  /** 1 = the ball goes exactly where aimed, 0 = its earlier motion is fully kept. */
  aimAssist: number;
}

export const createKickTuning = (): KickTuning => ({
  chargeTime: 0.9,
  patience: 0.8,
  ground: {
    shot: { minSpeed: 8, maxSpeed: 27, minLoft: 3, maxLoft: 17 },
    lob: { minSpeed: 10.4, maxSpeed: 17.5, minLoft: 43, maxLoft: 42 },
  },
  volley: {
    shot: { minSpeed: 14, maxSpeed: 30, minLoft: 5, maxLoft: 9 },
    lob: { minSpeed: 10, maxSpeed: 17, minLoft: 48, maxLoft: 42 },
  },
  bicycle: {
    shot: { minSpeed: 15, maxSpeed: 28, minLoft: 2, maxLoft: 4 },
    lob: { minSpeed: 10, maxSpeed: 17, minLoft: 45, maxLoft: 40 },
  },
  header: { minSpeed: 9, maxSpeed: 18, minLoft: 8, maxLoft: 1 },
  curlSpin: 45,
  aimAssist: 0.92,
});

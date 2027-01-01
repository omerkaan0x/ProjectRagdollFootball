/** How the ball is kept in the air. */
export interface JuggleTuning {
  /** Seconds from one touch to the next. Longer sends the ball higher. */
  airTime: number;
  /** Radians per second of backspin. */
  readonly backspin: number;
}

export const createJuggleTuning = (): JuggleTuning => ({
  airTime: 0.8,
  backspin: 5,
});

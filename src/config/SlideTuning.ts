/** How far a slide goes depends on the run before it: on its speed and on how long it has lasted. */
export interface SlideTuning {
  /** Seconds on the ground before the player starts to get up, for the slowest and for the fastest slide. */
  minDuration: number;
  duration: number;
  /** Seconds for which the player keeps the full speed after a full run-up. Otherwise the grass brakes sooner. */
  glideTime: number;
  /** Seconds from standing to lying. */
  dropTime: number;
  /** m/s gained by throwing oneself forward, without a run-up and after a full one. */
  push: number;
  boost: number;
  /** m/s at the start. Somebody who stands still only gets the lowest. */
  minSpeed: number;
  maxSpeed: number;
  /** Share of the speed that is left at the end. The player gets up with it and runs on. */
  endShare: number;
  /** m/s above which the sliding legs take others off their feet. */
  tackleSpeed: number;
  /** Largest distance between two legs, in metres, that counts as a tackle. */
  tackleReach: number;
}

export const createSlideTuning = (): SlideTuning => ({
  minDuration: 0.5,
  duration: 0.9,
  glideTime: 0.36,
  dropTime: 0.24,
  push: 0.4,
  boost: 2.2,
  minSpeed: 2.4,
  maxSpeed: 8.6,
  endShare: 0.4,
  tackleSpeed: 3,
  tackleReach: 0.24,
});

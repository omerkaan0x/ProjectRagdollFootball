export interface SlideTuning {
  /** Seconds on the ground before the player starts to get up. */
  duration: number;
  /** Seconds for which the player keeps the full speed before the grass starts to slow them down. */
  glideTime: number;
  /** Seconds from standing to lying. */
  dropTime: number;
  /** m/s gained over the running speed by throwing oneself forward. */
  boost: number;
  /** m/s at the start, no matter how slow or fast the player was. */
  minSpeed: number;
  maxSpeed: number;
  /** m/s that are left at the end. The player gets up with them and runs on. */
  endSpeed: number;
  /** m/s above which the sliding legs take others off their feet. */
  tackleSpeed: number;
  /** Largest distance between two legs, in metres, that counts as a tackle. */
  tackleReach: number;
}

export const createSlideTuning = (): SlideTuning => ({
  duration: 0.88,
  glideTime: 0.36,
  dropTime: 0.24,
  boost: 2.2,
  minSpeed: 5,
  maxSpeed: 8.6,
  endSpeed: 3.4,
  tackleSpeed: 3,
  tackleReach: 0.24,
});

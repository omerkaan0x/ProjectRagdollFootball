export interface SlideTuning {
  /** Seconds on the ground before the player starts to get up. */
  duration: number;
  /** Seconds from standing to lying. */
  dropTime: number;
  /** m/s gained over the running speed by throwing oneself forward. */
  boost: number;
  /** m/s at the start, no matter how slow or fast the player was. */
  minSpeed: number;
  maxSpeed: number;
  /** m/s that are left at the end. */
  endSpeed: number;
  /** m/s above which the sliding legs take others off their feet. */
  tackleSpeed: number;
  /** Largest distance between two legs, in metres, that counts as a tackle. */
  tackleReach: number;
}

export const createSlideTuning = (): SlideTuning => ({
  duration: 0.75,
  dropTime: 0.24,
  boost: 1.6,
  minSpeed: 5,
  maxSpeed: 8,
  endSpeed: 1.5,
  tackleSpeed: 3,
  tackleReach: 0.24,
});

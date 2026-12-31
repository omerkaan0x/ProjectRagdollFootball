/** How clients turn unevenly arriving snapshots into smooth movement. */
export interface PlaybackTuning {
  /** Seconds of past arrivals that decide how late the match is shown. */
  readonly memory: number;
  /** Share of the snapshots that must have arrived when they are needed. */
  readonly onTimeShare: number;
  /** Seconds. A worse connection stutters instead of falling further behind. */
  readonly maxDelay: number;
  /** The match may run this much faster or slower to adapt, as a share of the normal speed. */
  readonly catchUp: number;
  readonly slowDown: number;
  /** Seconds. A larger difference is skipped at once. */
  readonly jump: number;
}

export const createPlaybackTuning = (): PlaybackTuning => ({
  memory: 3,
  onTimeShare: 0.97,
  maxDelay: 0.25,
  catchUp: 0.2,
  slowDown: 0.1,
  jump: 0.6,
});

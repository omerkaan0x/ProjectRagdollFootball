export interface NetworkTuning {
  /** Where the match server listens. The browser reaches it through the web server, at `path`. */
  readonly port: number;
  readonly path: string;
  readonly playersPerTeam: number;
  /** The server sends the state of the match every so many ticks. */
  readonly ticksPerSnapshot: number;
  /** Seconds without input after which a player stands still, for example because the tab is hidden. */
  readonly inputTimeout: number;
  /** Seconds between two attempts to reach the server. */
  readonly retryDelay: number;
}

export const createNetworkTuning = (): NetworkTuning => ({
  port: 3001,
  path: '/match',
  playersPerTeam: 3,
  ticksPerSnapshot: 2,
  inputTimeout: 0.3,
  retryDelay: 2,
});

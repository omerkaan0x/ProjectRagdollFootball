export interface NetworkTuning {
  /** Where the match server listens. The browser reaches it through the web server, at `path`. */
  readonly port: number;
  readonly path: string;
  /** Clients report at least every so many ticks what they have received, so that the server notices a full line. */
  readonly ticksPerConfirmation: number;
  /** Seconds without input after which a player stands still, for example because the tab is hidden. */
  readonly inputTimeout: number;
  /** Seconds between two attempts to reach the server. */
  readonly retryDelay: number;
  /** Seconds between two measurements of the ping, and between two reports of everybody's ping. */
  readonly pingInterval: number;
  /** Seconds without any sign of life after which the server gives up on a client. */
  readonly silenceLimit: number;
}

export const createNetworkTuning = (): NetworkTuning => ({
  port: 3001,
  path: '/match',
  ticksPerConfirmation: 4,
  inputTimeout: 0.3,
  retryDelay: 2,
  pingInterval: 1,
  silenceLimit: 10,
});

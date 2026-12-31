/** A connection to imitate. Zeros mean the real connection as it is. */
export interface NetworkConditions {
  /** Milliseconds for the way to the server and back. */
  ping: number;
  /** Up to this many milliseconds more, different for every message. */
  jitter: number;
  /** Percent of the messages that get lost once and have to be sent again. */
  loss: number;
}

export const createNetworkConditions = (): NetworkConditions => ({ ping: 0, jitter: 0, loss: 0 });

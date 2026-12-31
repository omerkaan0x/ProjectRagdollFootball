import type { NetworkConditions } from './NetworkConditions';

/** Seconds, besides one ping, until a lost message is noticed and sent again. */
const LOSS_DETECTION = 0.1;

/**
 * When messages arrive on a bad connection. WebSockets keep the order, so every message also waits for the
 * ones before it. That is why a single loss holds up the whole match for a moment.
 */
export class LagModel {
  private lastArrival = 0;

  constructor(
    private readonly conditions: NetworkConditions,
    private readonly random: () => number = Math.random,
  ) {}

  /** Arrival of a message that is sent at `now`, in seconds. */
  arrivalOf(now: number): number {
    const { ping, jitter, loss } = this.conditions;
    const isLost = this.random() * 100 < loss;
    const travelTime = (ping / 2 + this.random() * jitter) / 1000 + (isLost ? ping / 1000 + LOSS_DETECTION : 0);
    this.lastArrival = Math.max(this.lastArrival, now + travelTime);
    return this.lastArrival;
  }
}

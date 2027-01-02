import type { PlaybackTuning } from '../../config/PlaybackTuning';
import { clamp } from '../../shared/math';

interface Arrival {
  readonly at: number;
  /** Local time minus server time: the unknown difference of the clocks plus the travel time. */
  readonly offset: number;
  /** Seconds between this snapshot and the one before it. */
  readonly gap: number;
}

/** Seconds in which a difference to the wanted time would be made up, if the speed limits allow it. */
const RESPONSE_TIME = 0.5;

/**
 * Decides which moment of the match to show: as recent as possible, but so late that the next snapshot has
 * nearly always arrived. A steady connection is shown almost live, an uneven one a little later. Time never
 * runs backwards and changes its speed only slightly, so nobody notices the adjustment.
 */
export class PlaybackClock {
  private arrivals: Arrival[] = [];
  /** The smallest offset of these arrivals. */
  private fastest = 0;
  private currentDelay = 0;
  private lastServerTime: number | null = null;
  private shown: number | null = null;
  private lastAdvance = 0;

  constructor(private readonly tuning: PlaybackTuning) {}

  /**
   * How far the screen should be behind the fastest message, in seconds. Every snapshot is needed when the one
   * before it is on the screen, so rare snapshots need more time as well as late ones.
   */
  get delay(): number {
    return this.currentDelay;
  }

  reset(): void {
    this.arrivals = [];
    this.fastest = this.currentDelay = 0;
    this.lastServerTime = this.shown = null;
  }

  /** Reports that the snapshot of `serverTime` has arrived now. */
  record(serverTime: number, now: number): void {
    const gap = serverTime - (this.lastServerTime ?? serverTime);
    this.lastServerTime = serverTime;
    this.arrivals.push({ at: now, offset: now - serverTime, gap });
    this.arrivals = this.arrivals.filter(({ at }) => now - at <= this.tuning.memory);
    this.judgeArrivals();
  }

  /** The server time to show. Waits at `newest`, the last moment that is known. */
  advance(now: number, newest: number): number {
    const elapsed = now - this.lastAdvance;
    this.lastAdvance = now;
    const wanted = now - this.fastest - this.delay;
    const { catchUp, slowDown, jump } = this.tuning;
    if (this.shown === null || Math.abs(wanted - this.shown) > jump) this.shown = wanted;
    else {
      const behind = wanted - this.shown - elapsed;
      this.shown += elapsed * (1 + clamp(behind / RESPONSE_TIME, -slowDown, catchUp));
    }
    this.shown = Math.min(this.shown, newest);
    return this.shown;
  }

  /** Only once per snapshot: a fast screen asks for the time much more often. */
  private judgeArrivals(): void {
    const { onTimeShare, maxDelay } = this.tuning;
    this.fastest = Math.min(...this.arrivals.map(({ offset }) => offset));
    const waits = this.arrivals.map(({ offset, gap }) => offset - this.fastest + gap).sort((a, b) => a - b);
    this.currentDelay = Math.min(waits[Math.ceil((waits.length - 1) * onTimeShare)]!, maxDelay);
  }
}

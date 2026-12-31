import type { PlaybackTuning } from '../../config/PlaybackTuning';
import { clamp } from '../../shared/math';

interface Arrival {
  readonly at: number;
  /** Local time minus server time: the unknown difference of the clocks plus the travel time. */
  readonly offset: number;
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
  private shown: number | null = null;
  private lastAdvance = 0;

  constructor(
    private readonly tuning: PlaybackTuning,
    /** Seconds between two snapshots. */
    private readonly interval: number,
  ) {}

  /** How far the screen should be behind the fastest message, in seconds. */
  get delay(): number {
    if (this.arrivals.length === 0) return 0;
    const offsets = this.arrivals.map(({ offset }) => offset).sort((a, b) => a - b);
    const late = offsets[Math.ceil((offsets.length - 1) * this.tuning.onTimeShare)]! - offsets[0]!;
    return Math.min(late + this.interval, this.tuning.maxDelay);
  }

  reset(): void {
    this.arrivals = [];
    this.shown = null;
  }

  /** Reports that the snapshot of `serverTime` has arrived now. */
  record(serverTime: number, now: number): void {
    this.arrivals.push({ at: now, offset: now - serverTime });
    this.arrivals = this.arrivals.filter(({ at }) => now - at <= this.tuning.memory);
  }

  /** The server time to show. Waits at `newest`, the last moment that is known. */
  advance(now: number, newest: number): number {
    const elapsed = now - this.lastAdvance;
    this.lastAdvance = now;
    const wanted = now - Math.min(...this.arrivals.map(({ offset }) => offset)) - this.delay;
    const { catchUp, slowDown, jump } = this.tuning;
    if (this.shown === null || Math.abs(wanted - this.shown) > jump) this.shown = wanted;
    else {
      const behind = wanted - this.shown - elapsed;
      this.shown += elapsed * (1 + clamp(behind / RESPONSE_TIME, -slowDown, catchUp));
    }
    this.shown = Math.min(this.shown, newest);
    return this.shown;
  }
}

import { clamp } from '../../shared/math';
import { blendSnapshots } from '../../simulation/blendSnapshots';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { PlaybackClock } from './PlaybackClock';

const MAX_SNAPSHOTS = 60;

/** Smooths snapshots that arrive from a server at uneven times. */
export class SnapshotBuffer {
  private snapshots: SimulationSnapshot[] = [];

  constructor(
    private readonly tickTime: number,
    private readonly clock: PlaybackClock,
  ) {}

  clear(): void {
    this.snapshots = [];
    this.clock.reset();
  }

  /** `now` is the local time in seconds. */
  push(snapshot: SimulationSnapshot, now: number): void {
    this.clock.record(this.timeOf(snapshot), now);
    this.snapshots.push(snapshot);
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
  }

  sample(now: number): SimulationSnapshot | null {
    const newest = this.snapshots.at(-1);
    if (!newest) return null;
    const time = this.clock.advance(now, this.timeOf(newest));
    while (this.snapshots.length > 1 && this.timeOf(this.snapshots[1]!) <= time) this.snapshots.shift();
    const [from, to] = this.snapshots;
    if (!from || !to) return newest;
    const start = this.timeOf(from);
    return blendSnapshots(from, to, clamp((time - start) / (this.timeOf(to) - start), 0, 1));
  }

  private timeOf({ tick }: SimulationSnapshot): number {
    return tick * this.tickTime;
  }
}

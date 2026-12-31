import { blendSnapshots } from '../../simulation/blendSnapshots';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';

/** Smooths the fixed ticks of a local match to the refresh rate of the screen. */
export class SnapshotInterpolator {
  private previous: SimulationSnapshot;
  private current: SimulationSnapshot;

  constructor(initial: SimulationSnapshot) {
    this.previous = initial;
    this.current = initial;
  }

  push(snapshot: SimulationSnapshot): void {
    this.previous = this.current;
    this.current = snapshot;
  }

  /** `alpha` is the share of the next tick that has already passed. */
  sample(alpha: number): SimulationSnapshot {
    return blendSnapshots(this.previous, this.current, alpha);
  }
}

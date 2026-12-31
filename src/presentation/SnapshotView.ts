import type { SimulationSnapshot } from '../simulation/SimulationSnapshot';

/** Anything that shows a part of the match. Views only read snapshots, never the simulation. */
export interface SnapshotView {
  update(snapshot: SimulationSnapshot): void;
}

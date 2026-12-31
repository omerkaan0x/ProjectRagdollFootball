import type { MatchPrediction } from '../prediction/MatchPrediction';
import type { SnapshotBuffer } from '../presentation/playback/SnapshotBuffer';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { SimulationSnapshot } from '../simulation/SimulationSnapshot';

/** The match as one client sees it: the others as the server tells, the own player ahead of it. */
export class OnlineView {
  constructor(
    private readonly buffer: SnapshotBuffer,
    private readonly prediction: MatchPrediction,
  ) {}

  join(playerId: string): void {
    this.buffer.clear();
    this.prediction.follow(playerId);
  }

  leave(): void {
    this.prediction.follow(null);
  }

  receive(snapshot: SimulationSnapshot, acknowledged: number, now: number): void {
    this.buffer.push(snapshot, now);
    this.prediction.compare(snapshot, acknowledged);
  }

  /** Returns the number under which the command has to be sent. */
  tick(command: PlayerCommand, now: number): number {
    return this.prediction.tick(command, this.buffer.sample(now));
  }

  show(now: number, alpha: number): SimulationSnapshot | null {
    const view = this.buffer.sample(now);
    return view && this.prediction.show(view, alpha);
  }
}

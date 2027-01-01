import { ZERO, add, clamp, distance, dot, horizontal, scale, sub, type Vec3 } from '../shared/math';
import type { CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';

/** Ticks over which the speed of a player is measured. In a shorter time every single step would count. */
const MEASURED_TICKS = 6;
/** Seconds. Nobody can be expected to run straight on for longer. */
const MAX_FORESIGHT = 0.25;

/**
 * Knows where the players are running. The newest message is already old when the server carries out the command of
 * this moment, and by then a running player has come a good deal further than the screen shows.
 */
export class Foresight {
  private snapshots: SimulationSnapshot[] = [];

  constructor(private readonly tickTime: number) {}

  learn(snapshot: SimulationSnapshot): void {
    this.snapshots.push(snapshot);
    while (this.snapshots.length > 1 && this.snapshots[1]!.tick <= snapshot.tick - MEASURED_TICKS) this.snapshots.shift();
  }

  clear(): void {
    this.snapshots = [];
  }

  /** Metres per second over the ground. */
  velocityOf(id: string): Vec3 {
    const [oldest] = this.snapshots;
    const newest = this.snapshots.at(-1);
    const from = oldest?.characters.find((character) => character.id === id);
    const to = newest?.characters.find((character) => character.id === id);
    if (!from || !to || newest === oldest) return ZERO;
    return scale(sub(placeOf(to), placeOf(from)), 1 / ((newest!.tick - oldest!.tick) * this.tickTime));
  }

  /** Metres between the path of a ball and the nearest player other than `ownId`, `seconds` after the newest message. */
  gapToPath(start: Vec3, way: Vec3, seconds: number, ownId: string): number {
    const others = this.snapshots.at(-1)?.characters.filter(({ id }) => id !== ownId) ?? [];
    const time = Math.min(seconds, MAX_FORESIGHT);
    const gaps = others.map((other) => {
      const place = add(placeOf(other), scale(this.velocityOf(other.id), time));
      return distanceToPath(place, horizontal(start), horizontal(way));
    });
    return Math.min(...gaps);
  }
}

const placeOf = ({ parts }: CharacterSnapshot): Vec3 => horizontal(parts[0]!.position);

const distanceToPath = (place: Vec3, start: Vec3, way: Vec3): number => {
  const share = clamp(dot(sub(place, start), way) / Math.max(dot(way, way), 1e-6), 0, 1);
  return distance(place, add(start, scale(way, share)));
};

import { ZERO, add, horizontal, scale, sub, type Transform, type Vec3 } from '../shared/math';
import { PART_NAMES, type SkeletonDefinition } from '../simulation/ragdoll/SkeletonDefinition';
import type { CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
import type { Motion } from './Motion';

/** Seconds. Nobody can be expected to run straight on for longer. */
const MAX_FORESIGHT = 0.5;
/** Ticks over which a change of speed is measured. */
const MEASURED_TICKS = 4;
/** Who speeds up, brakes or turns goes on with it for so many seconds, but on average not as strongly any more. */
const TURNING_TIME = 0.1;
const TURNING_STRENGTH = 0.5;

/** What one message tells about the players. */
interface News {
  readonly tick: number;
  readonly characters: readonly CharacterSnapshot[];
  /** The centre of mass of everybody: it moves evenly, while arms, legs and hips swing. */
  readonly centres: ReadonlyMap<string, Vec3>;
}

/** Guesses where the players are a moment after the newest message, because nobody can stop or turn round at once. */
export class Foresight {
  private news: News[] = [];

  constructor(
    private readonly tickTime: number,
    private readonly skeleton: SkeletonDefinition,
  ) {}

  /** Everybody as the newest message tells. */
  get newest(): readonly CharacterSnapshot[] {
    return this.news.at(-1)?.characters ?? [];
  }

  learn({ tick, characters }: SimulationSnapshot): void {
    this.news.push({ tick, characters, centres: new Map(characters.map(({ id, parts }) => [id, this.centreOf(parts)])) });
    while (this.news.length > 1 && this.news[1]!.tick <= tick - MEASURED_TICKS) this.news.shift();
  }

  clear(): void {
    this.news = [];
  }

  /** Metres per second over the ground. */
  velocityOf(id: string): Vec3 {
    return this.velocityBetween(this.news.at(-2), this.news.at(-1), id);
  }

  /** Where everybody is on the ground and how they move there, `seconds` after the newest message. */
  motionsIn(seconds: number): ReadonlyMap<string, Motion> {
    const time = Math.min(seconds, MAX_FORESIGHT);
    const turning = Math.min(time, TURNING_TIME);
    return new Map(
      this.newest.map(({ id, parts }) => {
        const velocity = this.velocityOf(id);
        const change = scale(this.accelerationOf(id), turning);
        const way = add(scale(velocity, time), scale(change, time - turning / 2));
        const position = add(horizontal(parts[0]!.position), way);
        return [id, { position, velocity: time < seconds ? ZERO : add(velocity, change) }];
      }),
    );
  }

  /** m/s² with which the player probably goes on. */
  private accelerationOf(id: string): Vec3 {
    const [oldest] = this.news;
    const [previous, newest] = this.news.slice(-2);
    if (!oldest || !newest || oldest === previous) return ZERO;
    // Both are averages, so they belong to the middle of their times.
    const seconds = ((newest.tick - oldest.tick) * this.tickTime) / 2;
    const change = sub(this.velocityOf(id), this.velocityBetween(oldest, previous, id));
    return scale(change, TURNING_STRENGTH / seconds);
  }

  private velocityBetween(earlier: News | undefined, later: News | undefined, id: string): Vec3 {
    const from = earlier?.centres.get(id);
    const to = later?.centres.get(id);
    if (!from || !to) return ZERO;
    return scale(sub(to, from), 1 / ((later!.tick - earlier!.tick) * this.tickTime));
  }

  /** Over the ground. */
  private centreOf(parts: readonly Transform[]): Vec3 {
    const masses = parts.map((_, index) => this.skeleton.parts[PART_NAMES[index]!].mass);
    const total = masses.reduce((sum, mass) => sum + mass, 0);
    return horizontal(parts.reduce((sum, { position }, index) => add(sum, scale(position, masses[index]! / total)), ZERO));
  }
}

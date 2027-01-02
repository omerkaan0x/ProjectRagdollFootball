import { scale, sub, type Vec3 } from '../shared/math';
import { GlidingPlace } from './GlidingPlace';
import type { Motion } from './Motion';

interface Player {
  readonly picture: GlidingPlace;
  /** What was expected of the player after the last tick. */
  readonly expected: Motion;
}

/**
 * Knows where the players are by now, as far as the server can tell. The news are a little old: without this, somebody
 * who runs alongside the own player would be shown a good step behind, and a tackle that looks right would miss.
 */
export class Whereabouts {
  private readonly players = new Map<string, Player>();

  constructor(
    /** Seconds in which somebody who runs differently than expected glides to the new place. */
    private readonly glideTime: number,
  ) {}

  reset(): void {
    this.players.clear();
  }

  /** `expected`: where everybody probably is after this tick, and how they move. */
  advance(expected: ReadonlyMap<string, Motion>, dt: number): void {
    for (const id of this.players.keys()) if (!expected.has(id)) this.players.delete(id);
    expected.forEach((motion, id) => {
      const player = this.players.get(id);
      if (player) this.correct(player, motion, dt);
      const picture = player?.picture ?? new GlidingPlace(this.glideTime);
      picture.advance(motion.position, dt);
      this.players.set(id, { picture, expected: motion });
    });
  }

  /** After the last tick. */
  motionOf(id: string | null): Motion | null {
    return (id !== null && this.players.get(id)?.picture.motion) || null;
  }

  /** The place on the screen. `alpha` is the share of the next tick that has passed. */
  placeOf(id: string, alpha: number): Vec3 | null {
    return this.players.get(id)?.picture.at(alpha) ?? null;
  }

  /** The news may say that the player moves differently. Nobody jumps because of that, and the picture does not either. */
  private correct({ picture, expected }: Player, { position, velocity }: Motion, dt: number): void {
    const before = sub(position, scale(velocity, dt));
    picture.compensate(sub(before, expected.position), sub(velocity, expected.velocity));
  }
}

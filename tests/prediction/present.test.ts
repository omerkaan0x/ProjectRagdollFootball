import { expect, onTestFinished, test, vi } from 'vitest';
import { distance, horizontal, length, normalize, scale, sub, vec3, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import type { SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';
import { OnlineSession, type OnlineClient } from '../support/OnlineSession';

const TICK = 1 / 60;

interface Moment {
  readonly shown: SimulationSnapshot;
  /** The server after it had carried out the command that belongs to the picture. */
  readonly real: SimulationSnapshot;
}

/** A match of two, in which every picture of the first player can be compared with what the server made of it. */
class Duel {
  readonly moments: Moment[] = [];
  private readonly shown: SimulationSnapshot[] = [];
  private readonly answers = new Map<number, SimulationSnapshot>();

  private constructor(readonly session: OnlineSession) {
    const { prediction } = this.client;
    const compare = prediction.compare.bind(prediction);
    vi.spyOn(prediction, 'compare').mockImplementation((snapshot, acknowledged) => {
      if (!this.answers.has(acknowledged)) this.answers.set(acknowledged, snapshot);
      compare(snapshot, acknowledged);
    });
  }

  static async begin(ping: number, jitter: number, loss: number): Promise<Duel> {
    const session = await OnlineSession.create({ players: 2, conditions: { ping, jitter, loss } });
    onTestFinished(() => session.dispose());
    const duel = new Duel(session);
    duel.run(2, () => []);
    return duel;
  }

  get client(): OnlineClient {
    return this.session.clients[0]!;
  }

  get rival(): OnlineClient {
    return this.session.clients[1]!;
  }

  run(seconds: number, decide: () => readonly Partial<PlayerCommand>[]): void {
    for (let i = Math.round(seconds / TICK); i > 0; i--) {
      this.session.run(TICK, decide());
      // The first command has the number 1.
      this.shown[this.shown.length || 1] = this.client.screen!;
    }
  }

  /** Every picture from now on, once the server has answered. */
  watch(seconds: number, decide: () => readonly Partial<PlayerCommand>[]): readonly Moment[] {
    const first = this.shown.length;
    this.run(seconds, decide);
    const last = this.shown.length;
    this.run(0.5, () => []);
    return this.shown.slice(first, last).flatMap((shown, i) => {
      const real = this.answers.get(first + i);
      return real ? [{ shown, real }] : [];
    });
  }
}

const placeOf = (screen: SimulationSnapshot, id: string): Vec3 =>
  horizontal(screen.characters.find((character) => character.id === id)!.parts[0]!.position);

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** The longest way of something in one tick, beyond what it really did in that tick. */
const longestJump = (moments: readonly Moment[], read: (snapshot: SimulationSnapshot) => Vec3): number =>
  Math.max(
    ...moments.slice(1).map(({ shown, real }, i) => {
      const before = moments[i]!;
      return distance(read(shown), read(before.shown)) - distance(read(real), read(before.real));
    }),
  );

/** Runs after the ball as the player sees it. */
const chase = (client: OnlineClient): Partial<PlayerCommand> => {
  const way = sub(horizontal(client.screen!.ball.position), placeOf(client.screen!, client.id));
  return { move: length(way) > 0.1 ? normalize(way) : vec3(0, 0, 0), sprint: length(way) > 2 };
};

test.each([
  ['usual', 60, 15, 0.5, 0.3],
  ['bad', 90, 40, 1, 0.45],
])('over a %s connection all things on the screen belong to the same moment', async (_name, ping, jitter, loss, allowed) => {
  const duel = await Duel.begin(ping, jitter, loss);
  const { client, rival } = duel;
  const ways = [vec3(1, 0, 0), vec3(0, 0, -1), vec3(-0.7, 0, 0.7), vec3(0, 0, 1)];
  let frame = 0;
  // The rival gets the ball and dribbles with it, while the own player runs alongside.
  for (let i = 0; i < 300 && duel.session.match.possession.ownerId !== rival.id; i++) duel.run(TICK, () => [{}, chase(rival)]);
  const moments = duel.watch(6, () => {
    const move = ways[Math.floor(frame++ / 90) % ways.length]!;
    return [{ move: scale(move, 0.9) }, { move }];
  });
  expect(moments.length).toBeGreaterThan(300);
  const own = (snapshot: SimulationSnapshot): Vec3 => placeOf(snapshot, client.id);
  const other = (snapshot: SimulationSnapshot): Vec3 => placeOf(snapshot, rival.id);
  const ball = (snapshot: SimulationSnapshot): Vec3 => horizontal(snapshot.ball.position);
  const between = (snapshot: SimulationSnapshot): Vec3 => sub(other(snapshot), own(snapshot));
  const error = (read: (snapshot: SimulationSnapshot) => Vec3): number =>
    mean(moments.map(({ shown, real }) => distance(read(shown), read(real))));
  expect(error(own)).toBeLessThan(0.08);
  for (const read of [other, between, ball]) expect(error(read)).toBeLessThan(allowed);
  for (const read of [own, other, ball]) expect(longestJump(moments, read)).toBeLessThan(0.2);
});

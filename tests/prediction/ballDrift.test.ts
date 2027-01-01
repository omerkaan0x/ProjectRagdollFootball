import { expect, onTestFinished, test } from 'vitest';
import { distance, vec3, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import { OnlineSession, type OnlineClient } from '../support/OnlineSession';

const TICK = 1 / 60;
/** Seconds that a command may need to the server. */
const MAX_TRAVEL = 0.3;

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Metres between the ball on the screen and the one on the server after the same commands. */
const driftWhile = async (seed: number, commands: readonly Partial<PlayerCommand>[]): Promise<number> => {
  const session = await OnlineSession.create({ conditions: { ping: 100, jitter: 10 }, seed });
  onTestFinished(() => session.dispose());
  const [client] = session.clients as [OnlineClient];
  session.run(1.5);
  const { x, z } = client.player.parts[0]!.position;
  session.match.resetBall(vec3(x, 0, z + 0.6));
  session.run(0.5);
  const shown: Vec3[] = [];
  const real: Vec3[] = [];
  for (const command of commands) {
    session.run(1, [command], () => {
      shown.push(client.screen!.ball.position);
      real.push(session.match.snapshot().ball.position);
    });
  }
  expect(session.match.characters[0]!.ballContacts).toBeGreaterThan(8);
  // Nobody knows when exactly the commands have arrived, so the best match counts.
  const delays = Array.from({ length: Math.round(MAX_TRAVEL / TICK) }, (_, ticks) => ticks);
  return Math.min(...delays.map((ticks) => mean(real.slice(60 + ticks).map((ball, i) => distance(ball, shown[60 + i]!)))));
};

test('the ball on the screen and the one on the server stay together while the player dribbles', async () => {
  const [forward, left, back] = [vec3(0, 0, 1), vec3(1, 0, 0), vec3(0, 0, -1)];
  const ways = [forward, left, forward, back, left, forward].map((move) => ({ move }));
  const drifts: number[] = [];
  for (const seed of [1, 2]) drifts.push(await driftWhile(seed, ways));
  expect(mean(drifts)).toBeLessThan(0.15);
});

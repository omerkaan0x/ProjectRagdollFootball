import { expect, test } from 'vitest';
import { createPlaybackTuning } from '../../src/config/PlaybackTuning';
import { LagModel } from '../../src/network/transport/LagModel';
import type { NetworkConditions } from '../../src/network/transport/NetworkConditions';
import { PlaybackClock } from '../../src/presentation/playback/PlaybackClock';

const FRAME = 1 / 60;

const createRandom = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Watches a minute of a match over an imitated connection. `interval`: seconds between two snapshots. */
const watch = (conditions: NetworkConditions, interval = FRAME) => {
  const lag = new LagModel(conditions, createRandom(4711));
  const clock = new PlaybackClock(createPlaybackTuning());
  const arrivals = Array.from({ length: Math.round(60 / interval) }, (_, index) => ({
    serverTime: index * interval,
    at: lag.arrivalOf(index * interval),
  }));
  const speeds: number[] = [];
  let newest: number | null = null;
  let previous: number | null = null;
  let age = 0;
  for (let now = 0; now < 59; now += FRAME) {
    while (arrivals[0] && arrivals[0].at <= now) {
      const { serverTime } = arrivals.shift()!;
      clock.record(serverTime, now);
      newest = serverTime;
    }
    if (newest === null) continue;
    const shown = clock.advance(now, newest);
    if (now > 4 && previous !== null) {
      speeds.push((shown - previous) / FRAME);
      age += now - shown - conditions.ping / 2000;
    }
    previous = shown;
  }
  return {
    slowest: Math.min(...speeds),
    fastest: Math.max(...speeds),
    frozen: speeds.filter((speed) => speed < 0.2).length / speeds.length,
    delay: age / speeds.length,
  };
};

test('a good connection is shown nearly live and without any stutter', () => {
  const { slowest, delay } = watch({ ping: 40, jitter: 5, loss: 0 });
  expect(slowest).toBeGreaterThan(0.85);
  expect(delay).toBeLessThan(0.05);
});

test.each([2, 4])('snapshots on every %ith tick are shown later, but just as smoothly', (ticks) => {
  const { slowest, delay } = watch({ ping: 40, jitter: 5, loss: 0 }, ticks * FRAME);
  expect(slowest).toBeGreaterThan(0.85);
  expect(delay).toBeLessThan((ticks + 2) * FRAME);
});

test('an uneven connection is shown later instead of stuttering', () => {
  const { slowest, delay } = watch({ ping: 120, jitter: 50, loss: 0 });
  expect(slowest).toBeGreaterThan(0.85);
  expect(delay).toBeLessThan(0.13);
});

test('on a connection with losses the match never jumps or runs backwards', () => {
  const { slowest, fastest, frozen } = watch({ ping: 200, jitter: 80, loss: 2 });
  expect(slowest).toBeGreaterThanOrEqual(-1e-9);
  expect(fastest).toBeLessThan(1.25);
  expect(frozen).toBeLessThan(0.1);
});

test('a long interruption is skipped instead of being played faster', () => {
  const clock = new PlaybackClock(createPlaybackTuning());
  for (let i = 0; i < 60; i++) {
    clock.record(i * FRAME, i * FRAME);
    clock.advance(i * FRAME, i * FRAME);
  }
  clock.record(10, 10);
  expect(clock.advance(10, 10)).toBeGreaterThan(9.7);
});

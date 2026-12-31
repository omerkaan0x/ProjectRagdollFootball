import { expect, test } from 'vitest';
import { createPlaybackTuning } from '../../src/config/PlaybackTuning';
import { LagModel } from '../../src/network/transport/LagModel';
import type { NetworkConditions } from '../../src/network/transport/NetworkConditions';
import { PlaybackClock } from '../../src/presentation/playback/PlaybackClock';

const INTERVAL = 1 / 30;
const FRAME = 1 / 60;

const createRandom = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Watches a minute of a match over an imitated connection. */
const watch = (conditions: NetworkConditions) => {
  const lag = new LagModel(conditions, createRandom(4711));
  const clock = new PlaybackClock(createPlaybackTuning(), INTERVAL);
  const arrivals = Array.from({ length: 1800 }, (_, index) => ({
    serverTime: index * INTERVAL,
    at: lag.arrivalOf(index * INTERVAL),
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
  expect(delay).toBeLessThan(0.07);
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
  const clock = new PlaybackClock(createPlaybackTuning(), INTERVAL);
  for (let i = 0; i < 30; i++) {
    clock.record(i * INTERVAL, i * INTERVAL);
    clock.advance(i * INTERVAL, i * INTERVAL);
  }
  clock.record(10, 10);
  expect(clock.advance(10, 10)).toBeGreaterThan(9.7);
});

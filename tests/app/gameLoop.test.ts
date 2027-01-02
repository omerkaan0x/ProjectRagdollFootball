import { afterEach, expect, test, vi } from 'vitest';
import { GameLoop } from '../../src/app/GameLoop';

afterEach(() => vi.unstubAllGlobals());

/** A screen that refreshes when it is told to, and a loop that runs on it. */
const start = () => {
  let refresh: FrameRequestCallback = () => undefined;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    refresh = callback;
    return 0;
  });
  vi.stubGlobal('performance', { now: () => 1000 });
  const ticks: number[] = [];
  const frames: { alpha: number; frameTime: number; now: number }[] = [];
  const loop = new GameLoop(1 / 60, {
    tick: (now) => ticks.push(now),
    render: (alpha, frameTime, now) => frames.push({ alpha, frameTime, now }),
  });
  loop.start();
  return { refreshAt: (milliseconds: number) => refresh(milliseconds), ticks, frames };
};

test('everything in a frame happens at the time of the screen refresh, no matter how late it is carried out', () => {
  const { refreshAt, ticks, frames } = start();
  refreshAt(1020);
  refreshAt(1040);
  expect(ticks).toEqual([1.02, 1.04]);
  expect(frames.map(({ now }) => now)).toEqual([1.02, 1.04]);
  expect(frames[1]!.frameTime).toBeCloseTo(0.02);
});

test('the simulation keeps its pace on a fast screen and on a slow one', () => {
  for (const rate of [30, 60, 144]) {
    const { refreshAt, ticks, frames } = start();
    for (let frame = 1; frame <= rate; frame++) refreshAt(1000 + (1000 * frame) / rate);
    expect(frames).toHaveLength(rate);
    expect(Math.abs(ticks.length - 60)).toBeLessThanOrEqual(1);
    frames.forEach(({ alpha }) => expect(alpha).toBeLessThanOrEqual(1));
  }
});

test('after a long break the game does not try to catch up with all of it', () => {
  const { refreshAt, ticks, frames } = start();
  refreshAt(6000);
  expect(ticks.length).toBeLessThanOrEqual(6);
  expect(frames[0]!.frameTime).toBeCloseTo(0.1);
});

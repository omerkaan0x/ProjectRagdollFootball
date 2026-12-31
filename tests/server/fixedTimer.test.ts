import { expect, onTestFinished, test } from 'vitest';
import { ExactAlarm } from '../../src/server/ExactAlarm';
import { FixedTimer } from '../../src/server/FixedTimer';
import { shortenWakeInterval } from '../../src/server/wakeInterval';

const TICK = 1 / 60;

/** Milliseconds by which every tick of one second came later than planned. */
const latenessOf = async (mustBeExact: boolean, wakeInterval = shortenWakeInterval()): Promise<number[]> => {
  const times: number[] = [];
  const timer = new FixedTimer(
    TICK,
    new ExactAlarm(wakeInterval),
    () => mustBeExact,
    () => times.push(performance.now()),
  );
  onTestFinished(() => timer.stop());
  timer.start();
  await new Promise((resolve) => setTimeout(resolve, 1000));
  timer.stop();
  const ahead = times.map((time, index) => time - index * TICK * 1000);
  return ahead.map((time) => time - Math.min(...ahead)).sort((a, b) => a - b);
};

test.each([
  ['as well as this computer can', shortenWakeInterval()],
  ['16 ms, like an old Node on Windows', 16],
])('ticks that matter come at the right moment (waking up: %s)', async (_name, wakeInterval) => {
  const lateness = await latenessOf(true, wakeInterval);
  expect(lateness.length).toBeGreaterThanOrEqual(58);
  // Single hiccups of a busy computer do not count.
  expect(lateness[Math.floor(lateness.length * 0.8)]).toBeLessThan(4);
});

test('otherwise only their number is right', async () => {
  const count = (await latenessOf(false)).length;
  expect(count).toBeGreaterThanOrEqual(54);
  expect(count).toBeLessThanOrEqual(61);
});

test('a tick may stop the timer', async () => {
  let ticks = 0;
  const timer: FixedTimer = new FixedTimer(
    TICK,
    new ExactAlarm(1),
    () => true,
    () => void (++ticks === 3 && timer.stop()),
  );
  timer.start();
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(ticks).toBe(3);
});

import { expect, test } from 'vitest';
import { Foresight } from '../../src/prediction/Foresight';
import { ZERO, vec3 } from '../../src/shared/math';
import { characterAt, snapshotAt } from '../support/snapshots';

const TICK = 1 / 60;
const AHEAD = vec3(0, 0, 3);

/** `me` stands at 0, the other one runs from `start` along the x axis with `speed`. */
const watch = (start: number, speed: number, ticks = 12): Foresight => {
  const foresight = new Foresight(TICK);
  for (let tick = 0; tick <= ticks; tick++) {
    foresight.learn(snapshotAt(tick, 0, [characterAt('me', 0), characterAt('other', start + speed * tick * TICK)]));
  }
  return foresight;
};

test('the speed of a player is known from the last messages', () => {
  const foresight = watch(4, -6);
  expect(foresight.velocityOf('other').x).toBeCloseTo(-6);
  expect(foresight.velocityOf('me')).toEqual(ZERO);
  expect(foresight.velocityOf('nobody')).toEqual(ZERO);
});

test('somebody who runs towards the path of the ball will be closer to it than the screen shows', () => {
  const foresight = watch(4, -6);
  expect(foresight.gapToPath(ZERO, AHEAD, 0, 'me')).toBeCloseTo(2.8);
  expect(foresight.gapToPath(ZERO, AHEAD, 0.2, 'me')).toBeCloseTo(1.6);
  expect(watch(4, 6).gapToPath(ZERO, AHEAD, 0.2, 'me')).toBeCloseTo(6.4);
});

test('the distance counts from the nearest point of the path', () => {
  const foresight = watch(2, 0);
  expect(foresight.gapToPath(vec3(0, 0.3, -1), AHEAD, 0.2, 'me')).toBeCloseTo(2);
  expect(foresight.gapToPath(ZERO, vec3(3, 1, 0), 0.2, 'me')).toBeCloseTo(0);
  expect(foresight.gapToPath(ZERO, vec3(-3, 0, 0), 0.2, 'me')).toBeCloseTo(2);
});

test('nobody is expected to run straight on for long, and alone there is nobody to fear', () => {
  const foresight = watch(4, -6);
  expect(foresight.gapToPath(ZERO, AHEAD, 5, 'me')).toBeGreaterThan(1);
  foresight.clear();
  expect(foresight.gapToPath(ZERO, AHEAD, 0.2, 'me')).toBe(Infinity);
});

import { expect, test } from 'vitest';
import { Whereabouts } from '../../src/prediction/Whereabouts';
import { vec3 } from '../../src/shared/math';

const FRAME = 1 / 60;
const at = (x: number, speed = 0) => new Map([['other', { position: vec3(x, 0, 0), velocity: vec3(speed, 0, 0) }]]);

/** Runs along the x axis for a second and tells the places on the screen. */
const run = (whereabouts: Whereabouts, start: number, speed: number, ticks = 60): number[] =>
  Array.from({ length: ticks }, (_, i) => {
    whereabouts.advance(at(start + speed * FRAME * (i + 1), speed), FRAME);
    return whereabouts.placeOf('other', 1)!.x;
  });

test('somebody who runs as expected is shown where they are by now', () => {
  const whereabouts = new Whereabouts(0.4);
  expect(whereabouts.placeOf('other', 1)).toBeNull();
  expect(run(whereabouts, 0, 6, 1)).toEqual([0.1]);
  expect(run(whereabouts, 0.1, 6).at(-1)).toBeCloseTo(6.1);
  expect(whereabouts.motionOf('other')!.velocity.x).toBeCloseTo(6);
  expect(whereabouts.motionOf(null)).toBeNull();
});

test('somebody who turns out to be somewhere else glides there without a jerk', () => {
  const whereabouts = new Whereabouts(0.4);
  const before = run(whereabouts, 0, 6);
  // They had turned round a while ago.
  const seen = [before.at(-1)!, ...run(whereabouts, 4, -6)];
  const speeds = seen.slice(1).map((x, i) => (x - seen[i]!) / FRAME);
  [6, ...speeds].slice(1).forEach((speed, i) => expect(Math.abs(speed - [6, ...speeds][i]!)).toBeLessThan(4));
  expect(seen.at(-1)).toBeCloseTo(-2, 0);
});

test('who has left is forgotten, and a fresh start begins at the new place', () => {
  const whereabouts = new Whereabouts(0.4);
  run(whereabouts, 0, 6);
  whereabouts.advance(new Map(), FRAME);
  expect(whereabouts.placeOf('other', 1)).toBeNull();
  run(whereabouts, 0, 6);
  whereabouts.reset();
  whereabouts.advance(at(-3), FRAME);
  expect(whereabouts.placeOf('other', 0)!.x).toBe(-3);
  expect(whereabouts.placeOf('other', 1)!.x).toBe(-3);
});

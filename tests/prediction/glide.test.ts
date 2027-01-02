import { expect, test } from 'vitest';
import { Glide } from '../../src/prediction/Glide';
import { GlidingPlace } from '../../src/prediction/GlidingPlace';
import { ZERO, sub, vec3 } from '../../src/shared/math';

const MOVE = vec3(0, 0, 1);
const FRAME = 1 / 60;

test('a corrected ball does not jump on the screen, but glides to its new place', () => {
  const glide = new Glide(0.25);
  glide.compensate(MOVE, ZERO);
  expect(glide.offset.z).toBe(-1);
  const seen: number[] = [];
  for (let i = 0; i < 90; i++) {
    glide.catchUp(FRAME);
    seen.push(glide.offset.z);
  }
  // A quarter of the way is left after the given time, and it never swings past its goal.
  expect(seen[14]).toBeCloseTo(-0.25, 1);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(Math.max(...seen)).toBeLessThanOrEqual(1e-9);
  expect(seen.at(-1)).toBeCloseTo(0, 3);
});

test('a ball that turns out to fly differently does not change its speed on the screen from one frame to the next', () => {
  const glide = new Glide(0.25);
  const [before, after] = [vec3(0, 0, 20), vec3(0, 0, 4)];
  glide.compensate(ZERO, sub(after, before));
  let shown = 0;
  let speed = before.z;
  for (let i = 1; i <= 60; i++) {
    glide.catchUp(FRAME);
    const next = after.z * FRAME * i + glide.offset.z;
    const nextSpeed = (next - shown) / FRAME;
    expect(Math.abs(nextSpeed - speed)).toBeLessThan(6);
    [shown, speed] = [next, nextSpeed];
  }
  expect(shown).toBeCloseTo(after.z, 1);
});

/** Where a picture is after each of `ticks` ticks if its right place moves with `speed` from `start`. */
const follow = (place: GlidingPlace, start: number, speed: number, ticks: number): number[] =>
  Array.from({ length: ticks }, (_, i) => {
    place.advance(vec3(0, 0, start + speed * FRAME * (i + 1)), FRAME);
    return place.at(1)!.z;
  });

test('without corrections the picture is where it should be, also between two ticks', () => {
  const place = new GlidingPlace(0.3);
  expect(place.at(0.5)).toBeNull();
  expect(place.motion).toBeNull();
  follow(place, 0, 6, 10);
  expect(place.at(1)!.z).toBeCloseTo(1);
  expect(place.at(0.5)!.z).toBeCloseTo(0.95);
  expect(place.motion!.velocity.z).toBeCloseTo(6);
});

test('a correction at once changes neither the place nor the speed of the picture from one tick to the next', () => {
  const place = new GlidingPlace(0.3);
  const before = follow(place, 0, 6, 10);
  place.compensate(MOVE, vec3(0, 0, -4));
  const seen = [before.at(-1)!, ...follow(place, 2, 2, 90)];
  const speeds = seen.slice(1).map((z, i) => (z - seen[i]!) / FRAME);
  expect(speeds[0]).toBeCloseTo(6, 0);
  speeds.slice(1).forEach((speed, i) => expect(Math.abs(speed - speeds[i]!)).toBeLessThan(1.2));
  expect(seen.at(-1)).toBeCloseTo(2 + 2 * 1.5, 1);
});

test('while the right place is moved bit by bit, the picture soon keeps up with it', () => {
  const place = new GlidingPlace(0.3);
  follow(place, 0, 6, 10);
  place.carry(vec3(0, 0, 2));
  const seen = follow(place, 1, 8, 60);
  expect(seen[0]! - 1).toBeLessThan(7 * FRAME);
  expect(seen.at(-1)).toBeCloseTo(1 + 8, 1);
  place.carry(ZERO);
  expect(follow(place, 9, 6, 60).at(-1)).toBeCloseTo(9 + 6, 1);
});

test('a ball is never shown below the grass, unless it really is there', () => {
  const place = new GlidingPlace(0.3, 0.14);
  place.advance(vec3(0, 0.2, 0), FRAME);
  place.compensate(vec3(0, 1, 0));
  place.advance(vec3(0, 0.5, 0), FRAME);
  expect(place.at(1)!.y).toBeCloseTo(0.14);
  place.reset();
  place.advance(vec3(0, 0.1, 0), FRAME);
  expect(place.at(1)!.y).toBeCloseTo(0.1);
});

test('after a fresh start the picture has nothing left to make up', () => {
  const place = new GlidingPlace(0.3);
  follow(place, 0, 6, 10);
  place.compensate(MOVE);
  place.reset();
  expect(place.at(1)).toBeNull();
  expect(follow(place, 5, 0, 1)).toEqual([5]);
});

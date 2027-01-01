import { expect, test } from 'vitest';
import { BallGlide } from '../../src/prediction/BallGlide';
import { ZERO, add, length, sub, vec3 } from '../../src/shared/math';

const PLACE = vec3(1, 0.1, 2);
const MOVE = vec3(0, 0, 1);
const FRAME = 1 / 60;

test('a corrected ball does not jump on the screen, but glides to its new place', () => {
  const glide = new BallGlide(0.25);
  glide.compensate(MOVE, ZERO);
  const corrected = add(PLACE, MOVE);
  expect(glide.shown(corrected)).toEqual(PLACE);
  const seen: number[] = [];
  for (let i = 0; i < 90; i++) {
    glide.catchUp(FRAME);
    seen.push(glide.shown(corrected).z);
  }
  // A quarter of the way is left after the given time, and it never swings past its goal.
  expect(seen[14]).toBeCloseTo(PLACE.z + 0.75, 1);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(Math.max(...seen)).toBeLessThanOrEqual(corrected.z + 1e-9);
  expect(seen.at(-1)).toBeCloseTo(corrected.z, 3);
});

test('a ball that turns out to fly differently does not change its speed on the screen from one frame to the next', () => {
  const glide = new BallGlide(0.25);
  const [before, after] = [vec3(0, 0, 20), vec3(0, 0, 4)];
  glide.compensate(ZERO, sub(after, before));
  let shown = 0;
  let speed = before.z;
  for (let i = 1; i <= 60; i++) {
    glide.catchUp(FRAME);
    const next = glide.shown(vec3(0, 0, after.z * FRAME * i)).z;
    const nextSpeed = (next - shown) / FRAME;
    expect(Math.abs(nextSpeed - speed)).toBeLessThan(6);
    [shown, speed] = [next, nextSpeed];
  }
  expect(shown).toBeCloseTo(after.z, 1);
});

test('a ball that is shown carefully covers only a share of its way', () => {
  const glide = new BallGlide(0.1);
  for (let i = 0; i < 4; i++) glide.fallBehind(MOVE, 0.5, 1);
  expect(length(glide.shown(vec3(0, 0, 4)))).toBeCloseTo(2);
  glide.reset();
  expect(glide.shown(PLACE)).toEqual(PLACE);
});

test('a ball is never shown below the grass', () => {
  const glide = new BallGlide(0.25, 0.11);
  glide.compensate(vec3(0, 1, 0), ZERO);
  expect(glide.shown(vec3(0, 1.2, 0)).y).toBeCloseTo(0.2);
  expect(glide.shown(vec3(0, 0.5, 0)).y).toBeCloseTo(0.11);
});

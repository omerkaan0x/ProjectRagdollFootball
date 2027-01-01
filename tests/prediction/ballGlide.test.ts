import { expect, test } from 'vitest';
import { BallGlide } from '../../src/prediction/BallGlide';
import { add, length, vec3 } from '../../src/shared/math';

const PLACE = vec3(1, 0.1, 2);
const MOVE = vec3(0, 0, 1);

test('a corrected ball does not jump on the screen, but glides to its new place', () => {
  const glide = new BallGlide(0.1);
  glide.compensate(MOVE);
  const corrected = add(PLACE, MOVE);
  expect(glide.shown(corrected)).toEqual(PLACE);
  glide.catchUp(0.1);
  expect(glide.shown(corrected).z).toBeCloseTo(PLACE.z + 1 - Math.exp(-1));
  for (let i = 0; i < 10; i++) glide.catchUp(0.1);
  expect(glide.shown(corrected).z).toBeCloseTo(corrected.z, 3);
});

test('a ball that is shown carefully covers only a share of its way', () => {
  const glide = new BallGlide(0.1);
  for (let i = 0; i < 4; i++) glide.fallBehind(MOVE, 0.5);
  expect(length(glide.shown(vec3(0, 0, 4)))).toBeCloseTo(2);
  glide.reset();
  expect(glide.shown(PLACE)).toEqual(PLACE);
});

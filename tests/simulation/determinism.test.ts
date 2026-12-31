import { expect, test } from 'vitest';
import { vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

const play = async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 2));
  driver.run(1.2, { move: vec3(0.3, 0, 1), sprint: true });
  driver.run(0.5, { move: vec3(0, 0, 1), shoot: true });
  driver.run(0.5, { move: vec3(0, 0, 1), lob: true });
  driver.run(0.02, { slide: true });
  driver.run(2.5, {});
  driver.run(0.02, { dive: true });
  driver.run(2.5, {});
  return driver.match.snapshot();
};

test('the same input gives exactly the same match', async () => {
  expect(await play()).toEqual(await play());
});

import { expect, test } from 'vitest';
import { length, vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

/** Too far away for any foot, but near enough to have been struck on the screen of the player. */
const OUT_OF_REACH = vec3(0, 0, 1.9);

/** Speed of the ball after a shot that misses it, and a claim some seconds later. */
const speedAfterClaim = async (command: { shoot?: boolean; tackle?: boolean }, wait: number): Promise<number> => {
  const driver = await MatchDriver.create({}, OUT_OF_REACH);
  driver.run(0.5);
  driver.run(0.2, command);
  driver.run(wait);
  expect(length(driver.ballVelocity)).toBeLessThan(0.5);
  driver.run(1 / 60, { hasHitBall: true });
  driver.run(0.1);
  return length(driver.ballVelocity);
};

test.each([
  ['during the swing', 0.1],
  ['while the leg comes back', 0.3],
  ['shortly after the swing', 0.6],
])('a shot that has missed the ball still counts when the player has seen it hit %s', async (_name, wait) => {
  expect(await speedAfterClaim({ shoot: true }, wait)).toBeGreaterThan(8);
});

test('long after the shot, without one, or for a tackle there is nothing to claim', async () => {
  expect(await speedAfterClaim({ shoot: true }, 1.5)).toBeLessThan(0.5);
  expect(await speedAfterClaim({}, 0.1)).toBeLessThan(0.5);
  expect(await speedAfterClaim({ tackle: true }, 0.1)).toBeLessThan(0.5);
});

test('a shot that has met the ball does not count twice', async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.6));
  driver.run(0.5);
  driver.run(0.2, { shoot: true });
  driver.run(0.4);
  const { z } = driver.ballVelocity;
  expect(z).toBeGreaterThan(8);
  const contacts = driver.match.characters[0]!.ballContacts;
  driver.run(0.3, { hasHitBall: true });
  expect(driver.match.characters[0]!.ballContacts).toBe(contacts);
});

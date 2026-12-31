import { expect, test } from 'vitest';
import { ZERO, vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

test('a very fast shot is stopped by the net and counts once', async () => {
  const driver = await MatchDriver.create({ position: vec3(-8, 0, -10) }, vec3(0, 0, 8));
  driver.match.ball.body.setVelocity(vec3(0, 3, 45), ZERO);
  driver.run(1);
  const { z } = driver.match.ball.body.position();
  const { length, goal } = driver.config.pitch;
  expect(z).toBeGreaterThan(length / 2);
  expect(z).toBeLessThan(length / 2 + goal.depth);
  expect(driver.match.snapshot().score.home).toBe(1);
});

test('a shot over the bar is not a goal and stays inside the arena', async () => {
  const driver = await MatchDriver.create({ position: vec3(-8, 0, -10) }, vec3(0, 0, 8));
  driver.match.ball.body.setVelocity(vec3(0, 9, 24), ZERO);
  driver.run(2);
  expect(driver.match.snapshot().score).toEqual({ home: 0, away: 0 });
  const { length, margin } = driver.config.pitch;
  expect(Math.abs(driver.match.ball.body.position().z)).toBeLessThan(length / 2 + margin);
});

test('a rolling ball slows down and stops', async () => {
  const driver = await MatchDriver.create({ position: vec3(-8, 0, -10) }, vec3(0, 0, -10));
  driver.match.ball.body.setVelocity(vec3(0, 0, 6), ZERO);
  driver.run(1);
  const early = driver.ballVelocity.z;
  driver.run(6);
  expect(driver.ballVelocity.z).toBeLessThan(early / 3);
});

import { expect, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { IDENTITY, ZERO, distance, vec3 } from '../../src/shared/math';
import { BallFlight } from '../../src/simulation/ball/BallFlight';
import { MatchDriver } from '../support/matchDriver';

test.each([
  ['a cross', vec3(0, 1.5, 0), vec3(2, 4, 6), 0.8, 0.06],
  ['a hard flat shot', vec3(0, 1, -10), vec3(0, 3, 20), 0.6, 0.06],
  ['a ball that bounces', vec3(0, 2, 0), vec3(0, 0, 6), 1.1, 0.08],
  ['a ball at rest', vec3(0, 0.14, 0), ZERO, 0.8, 0.03],
])('foretells the path of %s', async (_name, position, velocity, seconds, tolerance) => {
  const driver = await MatchDriver.create({ position: vec3(9, 0, -15) });
  const { body } = driver.match.ball;
  body.teleport({ position, rotation: IDENTITY });
  body.setVelocity(velocity, ZERO);
  const path = new BallFlight(driver.config.ball, 9.81, driver.match.dt).path(position, velocity, seconds);
  let tick = 0;
  driver.run(seconds, {}, () => {
    expect(distance(path[++tick]!, body.position()), `tick ${tick}`).toBeLessThan(tolerance);
  });
});

test('throws a ball past a place', () => {
  const flight = new BallFlight(createGameConfig().ball, 9.81, 1 / 60);
  const target = vec3(1, 1.8, -2);
  const from = vec3(-6, 0.14, 8);
  expect(distance(flight.path(from, flight.throwAt(from, target, 1.3), 1.3).at(-1)!, target)).toBeLessThan(0.02);
});

test('foretells how far a rolling ball comes', async () => {
  const driver = await MatchDriver.create({ position: vec3(9, 0, -15) });
  const { body } = driver.match.ball;
  const { radius } = driver.config.ball;
  body.teleport({ position: vec3(0, radius, 0), rotation: IDENTITY });
  body.setVelocity(vec3(0, 0, 5), vec3(5 / radius, 0, 0));
  const path = new BallFlight(driver.config.ball, 9.81, driver.match.dt).path(body.position(), vec3(0, 0, 5), 1);
  driver.run(1);
  expect(distance(path.at(-1)!, body.position())).toBeLessThan(0.15);
});

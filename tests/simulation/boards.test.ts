import { expect, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { IDENTITY, ZERO, distance, horizontal, vec3 } from '../../src/shared/math';
import { BallFlight } from '../../src/simulation/ball/BallFlight';
import { Boards } from '../../src/simulation/pitch/Boards';
import { MatchDriver } from '../support/matchDriver';

const { ball, pitch, physics } = createGameConfig();
const boards = new Boards(pitch, ball);

test('a ball on the pitch is left alone', () => {
  const rolling = { position: vec3(13, 1, -20), velocity: vec3(9, 2, -9) };
  expect(boards.reflect(rolling)).toEqual(rolling);
});

test('a ball that has come through the boards a little but already rolls back just lies at them', () => {
  const { position, velocity } = boards.reflect({ position: vec3(14.5, 0.14, 0), velocity: vec3(-2, 0, 1) });
  expect(position.x).toBeCloseTo(14.5 - ball.radius);
  expect(velocity).toEqual(vec3(-2, 0, 1));
});

test.each([
  ['the side', vec3(12, 0.5, 3), vec3(14, 1, 2)],
  ['the end', vec3(-8, 0.5, -20.5), vec3(1, 2, -12)],
  ['a corner', vec3(13, 0.5, 21), vec3(9, 1, 9)],
])('foretells how a ball bounces off %s', async (_name, position, velocity) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, 0) });
  const { body } = driver.match.ball;
  body.teleport({ position, rotation: IDENTITY });
  body.setVelocity(velocity, ZERO);
  const path = new BallFlight(ball, physics.gravity, driver.match.dt).follow({ position, velocity }, 24);
  let tick = 0;
  driver.run(0.4, {}, () => {
    const foretold = boards.reflect(path[++tick]!);
    expect(distance(foretold.position, body.position()), `tick ${tick}`).toBeLessThan(0.3);
  });
  // Whether it has hit the ground yet is a matter of one tick.
  const { velocity: foretold } = boards.reflect(path.at(-1)!);
  expect(distance(horizontal(foretold), horizontal(body.linearVelocity()))).toBeLessThan(1.5);
});

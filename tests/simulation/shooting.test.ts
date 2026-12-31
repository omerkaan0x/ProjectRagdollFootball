import { expect, test } from 'vitest';
import { length, vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);

const peakBallSpeed = (driver: MatchDriver, seconds: number): number => {
  let peak = 0;
  driver.run(seconds, {}, () => (peak = Math.max(peak, length(driver.ballVelocity))));
  return peak;
};

test('charging longer shoots harder', async () => {
  const speeds: number[] = [];
  for (const chargeTime of [0.05, 0.45, 1]) {
    const driver = await MatchDriver.create({}, vec3(0, 0, 0.45));
    driver.run(0.5);
    driver.run(chargeTime, { shoot: true });
    speeds.push(peakBallSpeed(driver, 0.6));
  }
  const [tap, half, full] = speeds as [number, number, number];
  expect(tap).toBeGreaterThan(6);
  expect(tap).toBeLessThan(14);
  expect(half).toBeGreaterThan(tap + 4);
  expect(full).toBeGreaterThan(23);
});

test.each([-0.6, 0, 0.6])('shoots where the player aims (yaw %f)', async (aimYaw) => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.45));
  driver.run(0.5);
  driver.run(0.6, { shoot: true, aimYaw });
  driver.run(0.45, { aimYaw });
  const { x, z } = driver.ballVelocity;
  expect(length(driver.ballVelocity)).toBeGreaterThan(12);
  expect(Math.atan2(x, z)).toBeCloseTo(aimYaw, 0);
  expect(Math.abs(Math.atan2(x, z) - aimYaw)).toBeLessThan(0.15);
});

test.each([
  ['walking', false],
  ['sprinting', true],
])('dribbles and shoots while %s', async (_name, sprint) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) }, vec3(0, 0, -14.3));
  driver.run(1.5, { move: FORWARD, sprint });
  const distance = driver.match.ball.body.position().z - driver.part('pelvis').position.z;
  expect(distance).toBeGreaterThan(0);
  expect(distance).toBeLessThan(1.6);
  driver.run(0.6, { move: FORWARD, sprint, shoot: true });
  let peak = 0;
  driver.run(0.5, { move: FORWARD, sprint }, () => (peak = Math.max(peak, driver.ballVelocity.z)));
  expect(peak).toBeGreaterThan(15);
  expect(driver.player.state).toBe('balanced');
});

test('steering sideways while shooting curls the ball', async () => {
  const sidewaysAfterShot = async (steer: number): Promise<number> => {
    const driver = await MatchDriver.create({ position: vec3(0, 0, -12) }, vec3(0, 0, -11.55));
    driver.run(0.5);
    driver.run(0.7, { shoot: true });
    driver.run(0.3, { move: vec3(steer, 0, 0) });
    const start = driver.ballVelocity.x;
    driver.run(0.5);
    return driver.ballVelocity.x - start;
  };
  expect(await sidewaysAfterShot(1)).toBeLessThan(-0.8);
  expect(await sidewaysAfterShot(-1)).toBeGreaterThan(0.8);
});

test('a player can score', async () => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, 10) }, vec3(0, 0, 10.45));
  driver.run(0.5);
  driver.run(0.6, { shoot: true });
  driver.run(1.5);
  expect(driver.match.snapshot().score).toEqual({ home: 1, away: 0 });
  driver.run(3);
  expect(length(driver.match.ball.body.position())).toBeLessThan(0.5);
});

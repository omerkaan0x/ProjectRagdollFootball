import { expect, test } from 'vitest';
import { horizontal, length, vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import { MatchDriver } from '../support/matchDriver';

const TICK = 1 / 60;
const FORWARD = vec3(0, 0, 1);

/** Presses jump for one tick and returns the highest pelvis position until `seconds` have passed. */
const jumpAndTrackPeak = (driver: MatchDriver, seconds: number, command: Partial<PlayerCommand> = {}): number => {
  driver.run(TICK, { ...command, jump: true });
  let peak = 0;
  driver.run(seconds, command, () => (peak = Math.max(peak, driver.part('pelvis').position.y)));
  return peak;
};

test('jumps to the configured height and lands on both feet', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  const standing = driver.part('pelvis').position.y;
  const rise = jumpAndTrackPeak(driver, 0.6) - standing;
  expect(rise).toBeGreaterThan(driver.config.jump.height * 0.85);
  expect(rise).toBeLessThan(driver.config.jump.height * 1.6);
  driver.run(1);
  expect(driver.player.state).toBe('balanced');
  expect(driver.part('pelvis').position.y).toBeCloseTo(standing, 1);
});

test('both feet leave the ground', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  driver.run(TICK, { jump: true });
  let highestLowerFoot = 0;
  driver.run(0.7, {}, () => {
    const lower = Math.min(driver.part('footL').position.y, driver.part('footR').position.y);
    highestLowerFoot = Math.max(highestLowerFoot, lower);
  });
  expect(highestLowerFoot).toBeGreaterThan(0.45);
});

test.each([0, 0.1, 0.2, 0.3, 0.4])('a sprinting jump keeps its speed and runs on (stride +%f s)', async (moment) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -18) });
  const sprinting = { move: FORWARD, sprint: true };
  driver.run(1 + moment, sprinting);
  const before = driver.part('pelvis').position.z;
  jumpAndTrackPeak(driver, 0.6, sprinting);
  expect(driver.part('pelvis').position.z - before).toBeGreaterThan(3);
  driver.run(1, sprinting);
  expect(driver.player.state).toBe('balanced');
  expect(length(horizontal(driver.body('pelvis').linearVelocity()))).toBeGreaterThan(5.5);
});

test('pressing jump again in the air does nothing', async () => {
  const single = await MatchDriver.create();
  single.run(1);
  const singlePeak = jumpAndTrackPeak(single, 0.7);
  const repeated = await MatchDriver.create();
  repeated.run(1);
  const repeatedPeak = jumpAndTrackPeak(repeated, 0.7, { jump: true });
  expect(repeatedPeak).toBeCloseTo(singlePeak, 2);
});

test('a player on the ground cannot jump', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  driver.body('chest').addImpulse(vec3(0, 0, -300));
  driver.run(0.6);
  expect(driver.player.state).toBe('fallen');
  driver.run(TICK, { jump: true });
  expect(driver.player.state).toBe('fallen');
});

test('a hard hit in the air knocks the player over', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  driver.run(TICK, { jump: true });
  driver.run(0.35);
  expect(driver.player.state).toBe('jumping');
  driver.body('chest').addImpulse(vec3(300, 0, 0));
  driver.run(0.4);
  expect(driver.player.state).toBe('fallen');
  driver.run(5);
  expect(driver.player.state).toBe('balanced');
});

test('charging a shot through a jump still shoots after the landing', async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.5));
  driver.run(0.5);
  driver.run(TICK, { shoot: true, jump: true });
  driver.run(1.1, { shoot: true });
  let peak = 0;
  driver.run(0.5, {}, () => (peak = Math.max(peak, length(driver.ballVelocity))));
  expect(peak).toBeGreaterThan(20);
  expect(driver.player.state).toBe('balanced');
});

test.each([0.2, 1])('every height offered in the tuning panel lands safely (%f m)', async (height) => {
  const driver = await MatchDriver.create();
  driver.config.jump.height = height;
  driver.run(1);
  const standing = driver.part('pelvis').position.y;
  const rise = jumpAndTrackPeak(driver, 0.8) - standing;
  expect(rise).toBeGreaterThan(height * 0.75);
  driver.run(1.2);
  expect(driver.player.state).toBe('balanced');
  expect(driver.part('pelvis').position.y).toBeCloseTo(standing, 1);
});

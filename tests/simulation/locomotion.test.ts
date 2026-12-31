import { expect, test } from 'vitest';
import { horizontal, length, rotate, rotationY, UNIT_Z, vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);

test.each([
  ['walks', false, 'walkSpeed'],
  ['sprints', true, 'sprintSpeed'],
] as const)('%s at the configured speed', async (_name, sprint, speedKey) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.run(1, { move: FORWARD, sprint });
  const from = driver.part('pelvis').position;
  driver.run(2, { move: FORWARD, sprint });
  const to = driver.part('pelvis').position;
  expect((to.z - from.z) / 2).toBeCloseTo(driver.config.locomotion[speedKey], 0);
  expect(Math.abs(to.x)).toBeLessThan(0.15);
  expect(driver.player.state).toBe('balanced');
});

test.each([
  ['walking', false],
  ['sprinting', true],
])('feet push off the ground instead of sliding while %s', async (_name, sprint) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.run(1, { move: FORWARD, sprint });
  const slip: number[] = [];
  driver.run(2, { move: FORWARD, sprint }, () => {
    for (const name of ['footL', 'footR'] as const) {
      const isPlanted = driver.part(name).position.y < 0.125;
      if (isPlanted) slip.push(length(horizontal(driver.body(name).linearVelocity())));
    }
  });
  const speed = length(horizontal(driver.body('pelvis').linearVelocity()));
  const averageSlip = slip.reduce((sum, value) => sum + value, 0) / slip.length;
  expect(slip.length).toBeGreaterThan(10);
  expect(averageSlip / speed).toBeLessThan(0.35);
});

test('both legs swing alternately', async () => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.run(1, { move: FORWARD });
  let leftAhead = 0;
  let rightAhead = 0;
  driver.run(2, { move: FORWARD }, () => {
    const gap = driver.part('footL').position.z - driver.part('footR').position.z;
    if (gap > 0.2) leftAhead++;
    if (gap < -0.2) rightAhead++;
  });
  expect(leftAhead).toBeGreaterThan(15);
  expect(rightAhead).toBeGreaterThan(15);
});

test('turns around at full sprint without falling', async () => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -8) });
  for (const direction of [vec3(0, 0, 1), vec3(1, 0, 0), vec3(0, 0, -1), vec3(-1, 0, 0), vec3(0, 0, 1)]) {
    driver.run(0.9, { move: direction, sprint: true });
    expect(driver.player.state).toBe('balanced');
    const facing = rotate(rotationY(driver.player.heading), UNIT_Z);
    expect(facing.x * direction.x + facing.z * direction.z).toBeGreaterThan(0.95);
  }
});

test('stops quickly when input ends', async () => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.run(1.5, { move: FORWARD, sprint: true });
  driver.run(1);
  expect(length(horizontal(driver.body('pelvis').linearVelocity()))).toBeLessThan(0.1);
  expect(driver.player.state).toBe('balanced');
});

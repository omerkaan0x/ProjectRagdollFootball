import { expect, test } from 'vitest';
import { vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

test('stands still without drifting or falling', async () => {
  const driver = await MatchDriver.create();
  driver.run(4);
  const pelvis = driver.part('pelvis').position;
  expect(driver.player.state).toBe('balanced');
  expect(pelvis.y).toBeGreaterThan(0.78);
  expect(Math.hypot(pelvis.x, pelvis.z)).toBeLessThan(0.05);
});

test('a small knock does not even stagger', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  driver.body('chest').addImpulse(vec3(30, 0, 0));
  driver.run(0.5, {}, () => expect(driver.player.balance).toBe(1));
  expect(driver.player.state).toBe('balanced');
});

test('a firm push staggers but does not knock over', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  driver.body('chest').addImpulse(vec3(90, 0, 0));
  driver.run(0.05);
  expect(driver.player.balance).toBeLessThan(1);
  driver.run(2);
  expect(driver.player.state).toBe('balanced');
  expect(driver.player.balance).toBe(1);
});

test.each([
  ['front', vec3(0, 0, -300)],
  ['back', vec3(0, 0, 300)],
  ['side', vec3(300, 0, 0)],
])('a hard hit from the %s knocks over and the player gets back up', async (_name, impulse) => {
  const driver = await MatchDriver.create();
  driver.run(1);
  driver.body('chest').addImpulse(impulse);
  driver.run(0.7);
  expect(driver.player.state).toBe('fallen');
  expect(driver.part('head').position.y).toBeLessThan(0.7);
  driver.run(5);
  expect(driver.player.state).toBe('balanced');
  expect(driver.part('head').position.y).toBeGreaterThan(1.25);
});

test('diving throws the player forward and they recover', async () => {
  const driver = await MatchDriver.create();
  driver.run(1, { move: vec3(0, 0, 1) });
  const start = driver.part('pelvis').position.z;
  driver.run(0.02, { dive: true });
  driver.run(1);
  expect(driver.player.state).toBe('fallen');
  expect(driver.part('pelvis').position.z - start).toBeGreaterThan(1.5);
  driver.run(5);
  expect(driver.player.state).toBe('balanced');
});

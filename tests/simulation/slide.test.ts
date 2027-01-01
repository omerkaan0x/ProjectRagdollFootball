import { expect, test } from 'vitest';
import { horizontal, length, vec3 } from '../../src/shared/math';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

const TICK = 1 / 60;
const FORWARD = vec3(0, 0, 1);
const SPRINT = { move: FORWARD, sprint: true };

/** A player who sprints for a while and then starts to slide. */
const slideAtSprint = async (ball = vec3(10, 0, 10), runUp = 1): Promise<MatchDriver> => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) }, ball);
  driver.run(runUp, SPRINT);
  driver.run(TICK, { ...SPRINT, slide: true });
  return driver;
};

const speedOf = (driver: MatchDriver): number => length(horizontal(driver.body('pelvis').linearVelocity()));

test.each([0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4])('slides feet first and gets up again (stride +%f s)', async (moment) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.run(1 + moment, SPRINT);
  const start = driver.part('pelvis').position.z;
  driver.run(TICK, { ...SPRINT, slide: true });
  driver.run(0.45, SPRINT);
  expect(driver.player.state).toBe('sliding');
  const pelvis = driver.part('pelvis').position;
  const [left, right] = [driver.part('footL').position.z - pelvis.z, driver.part('footR').position.z - pelvis.z];
  expect(pelvis.y).toBeLessThan(0.3);
  expect(Math.max(left, right)).toBeGreaterThan(0.7);
  expect(Math.min(left, right)).toBeGreaterThan(0.4);
  expect(driver.part('head').position.z).toBeLessThan(pelvis.z - 0.3);
  driver.run(0.6, SPRINT);
  expect(driver.part('pelvis').position.z - start).toBeGreaterThan(3);
  driver.run(1.6, SPRINT);
  expect(driver.player.state).toBe('balanced');
  expect(speedOf(driver)).toBeGreaterThan(5.5);
});

test('a slide after a long run keeps its speed, goes far and ends in a run', async () => {
  const driver = await slideAtSprint(vec3(10, 0, 10), 1.5);
  const start = driver.part('pelvis').position.z;
  driver.run(0.1, SPRINT);
  driver.run(0.25, SPRINT, () => expect(speedOf(driver)).toBeGreaterThan(7.5));
  driver.run(0.6, SPRINT, () => expect(speedOf(driver)).toBeGreaterThan(3));
  expect(driver.part('pelvis').position.z - start).toBeGreaterThan(5.5);
  // Getting up does not stop the player either.
  driver.run(0.8, SPRINT, () => expect(speedOf(driver)).toBeGreaterThan(1.8));
  expect(driver.player.state).toBe('balanced');
  driver.run(0.4, SPRINT);
  expect(speedOf(driver)).toBeGreaterThan(5.5);
});

/** How far the player gets before they start to rise. */
const slideAfter = async (walk: number, sprint: number): Promise<number> => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.run(walk, { move: FORWARD });
  driver.run(sprint, SPRINT);
  const start = driver.part('pelvis').position.z;
  driver.run(TICK, { ...SPRINT, slide: true });
  while (driver.player.state === 'sliding') driver.run(TICK, SPRINT);
  return driver.part('pelvis').position.z - start;
};

test('the longer the run before it, the further a slide goes', async () => {
  const distances: number[] = [];
  for (const sprint of [0, 0.1, 0.3, 0.6, 1.5]) distances.push(await slideAfter(1, sprint));
  distances.slice(1).forEach((distance, index) => expect(distance).toBeGreaterThan(distances[index]! + 0.3));
  // Somebody who has only just pressed the sprint key gets less than half as far as somebody at full pace.
  expect(distances[1]).toBeLessThan(2.5);
  expect(distances.at(-1)).toBeGreaterThan(5.5);
});

test('a player who stands still only slides a little', async () => {
  const driver = await MatchDriver.create();
  driver.run(0.5);
  driver.run(TICK, { slide: true });
  driver.run(1);
  expect(driver.part('pelvis').position.z).toBeGreaterThan(0.5);
  expect(driver.part('pelvis').position.z).toBeLessThan(1.3);
  driver.run(1.5);
  expect(driver.player.state).toBe('balanced');
  expect(driver.part('head').position.y).toBeGreaterThan(1.25);
});

test('sliding wins the ball', async () => {
  const driver = await slideAtSprint(vec3(0, 0, -7.5));
  driver.run(0.7, SPRINT);
  expect(driver.ballVelocity.z).toBeGreaterThan(2);
  expect(driver.match.ball.body.position().z).toBeGreaterThan(-6);
});

test.each([
  ['takes somebody in the way off their feet', 0, 'fallen'],
  ['misses somebody who is a metre away', 1, 'balanced'],
])('sliding %s', async (_name, offset, state) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.match.addCharacter({ id: 'other', team: 'away', position: vec3(offset, 0, -7.5), yaw: Math.PI });
  driver.run(1, SPRINT);
  driver.run(TICK, { ...SPRINT, slide: true });
  driver.run(0.7, SPRINT);
  expect(driver.characterOf('other').state).toBe(state);
  driver.run(6);
  expect(driver.characterOf('other').state).toBe('balanced');
  expect(driver.player.state).toBe('balanced');
});

test('jumping over a slide keeps the player up', async () => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.match.addCharacter({ id: 'other', team: 'away', position: vec3(0, 0, -7), yaw: Math.PI });
  driver.config.jump.height = 0.8;
  driver.run(1, SPRINT);
  driver.run(TICK, { ...SPRINT, slide: true });
  const states = new Set<string>();
  const watch = (): void => void states.add(driver.characterOf('other').state);
  driver.runAll(TICK, { [PLAYER_ID]: SPRINT, other: { jump: true, ...SPRINT, move: vec3(0, 0, -1) } }, watch);
  driver.runAll(0.7, { [PLAYER_ID]: SPRINT, other: { move: vec3(0, 0, -1), sprint: true } }, watch);
  expect(states.has('jumping')).toBe(true);
  expect(states.has('fallen')).toBe(false);
});

test('nobody slides in the air', async () => {
  const driver = await MatchDriver.create();
  driver.run(0.5);
  driver.run(TICK, { jump: true });
  driver.run(0.3);
  driver.run(TICK, { slide: true });
  expect(driver.player.state).toBe('jumping');
});

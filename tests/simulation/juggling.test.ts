import { describe, expect, test } from 'vitest';
import { distance, horizontal, length, rotate, rotationY, vec3, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import type { PartName } from '../../src/simulation/ragdoll/SkeletonDefinition';
import { MatchDriver } from '../support/matchDriver';
import { throwBall } from '../support/throwBall';

const FORWARD = vec3(0, 0, 1);
const WALK = { move: FORWARD };
const SPRINT = { move: FORWARD, sprint: true };
const JUGGLE = { juggle: true };
const TICK = 1 / 60;
/** Highest place at which the middle of a ball on the grass can be. */
const ON_GRASS = 0.2;
const PLAYING_PARTS: readonly PartName[] = ['footL', 'footR', 'upperLegL', 'upperLegR'];

const withBall = async (run: Partial<PlayerCommand> = {}): Promise<MatchDriver> => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) }, vec3(0, 0.14, -14.35));
  driver.run(1.3, run);
  return driver;
};

const ballOf = ({ match }: MatchDriver): Vec3 => match.ball.body.position();
const gapToBall = (driver: MatchDriver): number =>
  distance(horizontal(ballOf(driver)), horizontal(driver.part('pelvis').position));

/** Watches how the ball is played while a command is carried out. */
const watch = (driver: MatchDriver) => {
  const parts: PartName[] = [];
  let contacts = driver.match.characters[0]!.ballContacts;
  let ticks = 0;
  let grassTicks = 0;
  return {
    parts,
    get shareOnGrass(): number {
      return grassTicks / ticks;
    },
    look(): void {
      ticks++;
      if (ballOf(driver).y < ON_GRASS) grassTicks++;
      const { ballContacts } = driver.match.characters[0]!;
      if (ballContacts === contacts) return;
      contacts = ballContacts;
      const gapOf = (part: PartName): number => distance(driver.part(part).position, ballOf(driver));
      parts.push([...PLAYING_PARTS].sort((a, b) => gapOf(a) - gapOf(b))[0]!);
    },
  };
};

test.each([
  ['standing', {}],
  ['walking', WALK],
  ['sprinting', SPRINT],
])('a short press flicks the ball up, %s', async (_, run) => {
  const driver = await withBall(run);
  let highest = 0;
  driver.run(TICK, { ...run, ...JUGGLE });
  driver.run(0.7, run, () => (highest = Math.max(highest, ballOf(driver).y)));
  expect(highest).toBeGreaterThan(0.8);
  expect(gapToBall(driver)).toBeLessThan(1);
  expect(driver.player.state).toBe('balanced');
});

test('while the key is held, both feet and a knee keep the ball in the air', async () => {
  const driver = await withBall();
  driver.run(0.5, JUGGLE);
  const play = watch(driver);
  driver.run(6, JUGGLE, play.look);
  expect(play.shareOnGrass).toBe(0);
  expect(play.parts.length).toBeGreaterThanOrEqual(7);
  expect(play.parts).toContain('footL');
  expect(play.parts).toContain('footR');
  expect(play.parts.some((part) => part.startsWith('upperLeg'))).toBe(true);
});

test('a player can walk and change direction while juggling', async () => {
  const driver = await withBall(WALK);
  driver.run(0.7, { ...WALK, ...JUGGLE });
  const play = watch(driver);
  const start = driver.part('pelvis').position;
  for (const yaw of [0, 1, 2.5, 1.2]) driver.run(1.4, { move: rotate(rotationY(yaw), FORWARD), ...JUGGLE }, play.look);
  expect(play.shareOnGrass).toBeLessThan(0.1);
  expect(play.parts.length).toBeGreaterThanOrEqual(5);
  expect(distance(horizontal(start), horizontal(driver.part('pelvis').position))).toBeGreaterThan(3);
});

test('a ball that comes flying is taken out of the air', async () => {
  const driver = await MatchDriver.create();
  driver.run(0.5);
  throwBall(driver, vec3(1, 0.5, 9), vec3(0.1, 0.6, 0.55), 1.1);
  const before = driver.match.characters[0]!.ballContacts;
  driver.run(0.6);
  driver.run(1.2, JUGGLE);
  expect(driver.match.characters[0]!.ballContacts).toBeGreaterThan(before);
  expect(gapToBall(driver)).toBeLessThan(1);
});

describe('a click after the flick', () => {
  test.each([
    ['while the foot is still at the ball', 0.15],
    ['while the ball is in the air', 0.5],
  ])('becomes a volley, %s', async (_, delay) => {
    const driver = await withBall();
    driver.run(TICK, JUGGLE);
    driver.run(delay);
    driver.run(0.2, { shoot: true });
    let height = 0;
    let fastest = 0;
    driver.run(1, {}, () => {
      const speed = length(driver.ballVelocity);
      if (speed > fastest + 5) height = ballOf(driver).y;
      fastest = Math.max(fastest, speed);
    });
    expect(fastest).toBeGreaterThan(11);
    expect(height).toBeGreaterThan(0.3);
  });
});

test('without a ball nearby nothing happens', async () => {
  const driver = await MatchDriver.create();
  driver.run(1);
  const [before, ball] = [driver.part('pelvis').position, ballOf(driver)];
  driver.run(1.5, JUGGLE);
  expect(distance(driver.part('pelvis').position, before)).toBeLessThan(0.1);
  expect(distance(ballOf(driver), ball)).toBeLessThan(0.01);
});

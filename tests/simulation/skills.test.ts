import { describe, expect, test } from 'vitest';
import { degrees, distance, horizontal, length, vec3, wrapAngle, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import { MatchDriver } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);
const WALK = { move: FORWARD };
const SPRINT = { move: FORWARD, sprint: true };
const TICK = 1 / 60;
const PACES: readonly [string, Partial<PlayerCommand>][] = [
  ['standing', {}],
  ['walking', WALK],
  ['sprinting', SPRINT],
];

const withBall = async (run: Partial<PlayerCommand> = {}): Promise<MatchDriver> => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) }, vec3(0, 0.14, -14.35));
  driver.run(1.3, run);
  return driver;
};

const ballOf = ({ match }: MatchDriver): Vec3 => match.ball.body.position();
const contactsOf = ({ match }: MatchDriver): number => match.characters[0]!.ballContacts;
/** From the player to the ball. The player runs towards +Z. */
const toBall = (driver: MatchDriver): Vec3 => {
  const { x, z } = driver.part('pelvis').position;
  return horizontal(vec3(ballOf(driver).x - x, 0, ballOf(driver).z - z));
};
const yawOfBody = (driver: MatchDriver): number => {
  const { x, y, z, w } = driver.part('pelvis').rotation;
  return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
};

describe('roulette', () => {
  test.each(PACES)('spins once around with the ball, %s', async (_, run) => {
    const driver = await withBall(run);
    const contacts = contactsOf(driver);
    let yaw = yawOfBody(driver);
    let turned = 0;
    let highest = 0;
    const look = (): void => {
      turned += wrapAngle(yawOfBody(driver) - yaw);
      yaw = yawOfBody(driver);
      highest = Math.max(highest, ballOf(driver).y);
    };
    driver.run(TICK, { ...run, roulette: true }, look);
    driver.run(1.3, run, look);
    expect(Math.abs(turned)).toBeGreaterThan(degrees(320));
    expect(Math.abs(turned)).toBeLessThan(degrees(400));
    expect(contactsOf(driver) - contacts).toBeGreaterThanOrEqual(2);
    expect(highest).toBeLessThan(0.35);
    expect(length(toBall(driver))).toBeLessThan(1.4);
    expect(driver.player.state).toBe('balanced');
  });
});

describe('rainbow flick', () => {
  test.each(PACES)('sends the ball from behind over the own head, %s', async (_, run) => {
    const driver = await withBall(run);
    let wasBehind = false;
    let clearance = -Infinity;
    const look = (): void => {
      if (toBall(driver).z < -0.25) wasBehind = true;
      if (wasBehind && Math.abs(toBall(driver).z) < 0.15) {
        clearance = Math.max(clearance, ballOf(driver).y - driver.part('head').position.y);
      }
    };
    driver.run(TICK, { ...run, rainbow: true }, look);
    driver.run(1.6, run, look);
    expect(wasBehind).toBe(true);
    expect(clearance).toBeGreaterThan(0.3);
    expect(toBall(driver).z).toBeGreaterThan(0.2);
    expect(length(toBall(driver))).toBeLessThan(1.4);
    expect(driver.player.state).toBe('balanced');
  });

  test('a click while the ball comes down becomes a volley', async () => {
    const driver = await withBall(WALK);
    driver.run(TICK, { ...WALK, rainbow: true });
    driver.run(1.2, WALK);
    driver.run(0.2, { ...WALK, shoot: true });
    let fastest = 0;
    driver.run(1, WALK, () => (fastest = Math.max(fastest, length(driver.ballVelocity))));
    expect(fastest).toBeGreaterThan(12);
  });
});

describe.each(['roulette', 'rainbow'] as const)('%s', (skill) => {
  test('without a ball nearby nothing happens', async () => {
    const driver = await MatchDriver.create();
    driver.run(1);
    const [place, yaw] = [driver.part('pelvis').position, yawOfBody(driver)];
    driver.run(TICK, { [skill]: true });
    driver.run(1);
    expect(distance(driver.part('pelvis').position, place)).toBeLessThan(0.1);
    expect(Math.abs(wrapAngle(yawOfBody(driver) - yaw))).toBeLessThan(degrees(10));
  });

  test.each([
    ['a jump', { jump: true }],
    ['a slide', { slide: true }],
    ['a shot', { shoot: true }],
  ])('%s in the middle of it does not confuse the player', async (_, press) => {
    const driver = await withBall();
    const standing = driver.part('head').position.y;
    driver.run(1, SPRINT);
    driver.run(TICK, { ...SPRINT, [skill]: true });
    driver.run(0.25, SPRINT);
    driver.run(TICK, { ...SPRINT, ...press });
    driver.run(3);
    expect(driver.player.state).toBe('balanced');
    expect(driver.part('head').position.y).toBeGreaterThan(standing - 0.05);
  });

  test('a hard blow ends it and the player gets up again', async () => {
    const driver = await withBall(WALK);
    driver.run(TICK, { ...WALK, [skill]: true });
    driver.run(0.3, WALK);
    driver.body('chest').addImpulse(vec3(300, 0, 0));
    let hasFallen = false;
    driver.run(6, {}, () => (hasFallen ||= driver.player.state === 'fallen'));
    expect(hasFallen).toBe(true);
    expect(driver.player.state).toBe('balanced');
  });
});

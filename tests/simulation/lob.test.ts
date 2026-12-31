import { expect, test } from 'vitest';
import { distance, horizontal, vec3, type Vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);
const HEAD_HEIGHT = 1.8;

interface Flight {
  readonly top: number;
  /** Height of the ball after 3 m. */
  readonly overDefender: number;
  readonly landing: Vec3;
}

/** Follows the ball from the boot until it comes down. */
const watchFlight = (driver: MatchDriver, command = {}): Flight => {
  const place = (): Vec3 => driver.match.ball.body.position();
  let start: Vec3 | null = null;
  let top = 0;
  let overDefender = 0;
  let landing: Vec3 | null = null;
  driver.run(3, command, () => {
    if (!start && driver.ballVelocity.y > 3) start = place();
    if (!start || landing) return;
    const { y } = place();
    if (distance(horizontal(place()), horizontal(start)) < 3) overDefender = y;
    if (y < 0.2 && top > 1) landing = place();
    top = Math.max(top, y);
  });
  expect(landing).not.toBeNull();
  return { top, overDefender, landing: landing! };
};

/** Far from the goal, so that the ball has room to fly. */
const START = -12;

const lobStanding = async (holdTime: number, aimYaw = 0): Promise<Flight> => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, START) }, vec3(0, 0, START + 0.45));
  driver.run(0.5);
  driver.run(holdTime, { lob: true, aimYaw });
  return watchFlight(driver, { aimYaw });
};

test('a tap chips the ball over a player, holding longer crosses the pitch', async () => {
  const chip = await lobStanding(0.05);
  expect(chip.overDefender).toBeGreaterThan(HEAD_HEIGHT);
  expect(chip.landing.z - START).toBeLessThan(12);
  const cross = await lobStanding(1);
  expect(cross.top).toBeGreaterThan(4);
  expect(cross.landing.z - START).toBeGreaterThan(18);
});

test.each([-0.6, 0.6])('lobs where the player aims (yaw %f)', async (aimYaw) => {
  const { landing } = await lobStanding(0.6, aimYaw);
  expect(Math.abs(Math.atan2(landing.x, landing.z - START) - aimYaw)).toBeLessThan(0.12);
});

test.each([
  ['walking', false, 0.05],
  ['walking', false, 0.5],
  ['sprinting', true, 0.05],
  ['sprinting', true, 0.5],
])('lobs cleanly at any moment of the stride while %s (sprint: %s, held for %f s)', async (_name, sprint, holdTime) => {
  const running = { move: FORWARD, sprint };
  for (const moment of [0, 0.1, 0.2, 0.3, 0.4]) {
    const driver = await MatchDriver.create({ position: vec3(0, 0, -18) }, vec3(0, 0, -17.4));
    driver.run(1 + moment, running);
    driver.run(holdTime, { ...running, lob: true });
    const { overDefender, landing } = watchFlight(driver, running);
    expect(overDefender).toBeGreaterThan(HEAD_HEIGHT);
    // The swinging leg must not hit the ball a second time.
    expect(Math.abs(landing.x)).toBeLessThan(0.6);
    expect(driver.player.state).toBe('balanced');
  }
});

test('a lob flies over somebody who stands in the way', async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.45));
  driver.match.addCharacter({ id: 'defender', team: 'away', position: vec3(0, 0, 3.4), yaw: Math.PI });
  driver.run(0.5);
  driver.run(0.3, { lob: true });
  expect(watchFlight(driver).landing.z).toBeGreaterThan(8);
});

test('the first button decides: pressing the other one as well does not change the kick', async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.45));
  driver.run(0.5);
  driver.run(0.4, { lob: true });
  driver.run(0.02, { lob: true, shoot: true });
  expect(watchFlight(driver).top).toBeGreaterThan(2.5);
});

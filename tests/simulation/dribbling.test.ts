import { expect, test } from 'vitest';
import { createBallTuning } from '../../src/config/PitchTuning';
import { distance, horizontal, length, rotate, rotationY, sub, UNIT_Z, vec3, ZERO, type Vec3 } from '../../src/shared/math';
import { BallRoll } from '../../src/simulation/ball/BallRoll';
import { BallToucher } from '../../src/simulation/character/dribble/BallToucher';
import { footballerBoot } from '../../src/simulation/ragdoll/footballerSkeleton';
import { footOf, SIDES, type Side } from '../../src/simulation/ragdoll/SkeletonDefinition';
import { MatchDriver } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);
const START = vec3(0, 0, -8);
const STRIDE_MOMENTS = [0, 0.1, 0.2, 0.3];

const towards = (degreesToLeft: number): Vec3 => rotate(rotationY((degreesToLeft * Math.PI) / 180), UNIT_Z);

const createDribbler = (ball: Vec3 = vec3(0, 0, -7.4)): Promise<MatchDriver> =>
  MatchDriver.create({ position: START }, ball);

const ballGap = (driver: MatchDriver): number =>
  length(horizontal(sub(driver.match.ball.body.position(), driver.part('pelvis').position)));

/** Feet whose boot is at most `reach` metres away from the ball. */
const feetAtBall = (driver: MatchDriver, reach: number): Side[] => {
  const toucher = new BallToucher(
    { ...driver.config.dribble, contactGap: reach },
    footballerBoot,
    driver.config.ball.radius,
  );
  return SIDES.filter((side) => toucher.isTouching(driver.body(footOf(side)), driver.match.ball.body));
};

test.each([
  ['walking', false],
  ['sprinting', true],
])('only a boot at the ball can change its speed while %s', async (_name, sprint) => {
  const driver = await createDribbler();
  let velocity = driver.ballVelocity;
  let wasAtBall = feetAtBall(driver, 0.1).length > 0;
  let touches = 0;
  driver.run(3, { move: FORWARD, sprint }, () => {
    const change = distance(driver.ballVelocity, velocity);
    if (change > 0.07) {
      touches++;
      expect(wasAtBall || feetAtBall(driver, 0.1).length > 0).toBe(true);
    }
    velocity = driver.ballVelocity;
    wasAtBall = feetAtBall(driver, 0.1).length > 0;
  });
  expect(touches).toBeGreaterThanOrEqual(4);
  expect(ballGap(driver)).toBeLessThan(1.2);
});

test('both feet take part in dribbling', async () => {
  const driver = await createDribbler();
  const used = new Set<Side>();
  driver.run(3, { move: FORWARD }, () => feetAtBall(driver, 0.03).forEach((side) => used.add(side)));
  expect(used.size).toBe(2);
});

test.each([
  ['left', 0.35],
  ['right', -0.35],
] as const)('the %s foot goes to a ball on its side', async (side, x) => {
  const driver = await createDribbler(vec3(x, 0, -7.6));
  let first: Side | undefined;
  driver.run(1, { move: FORWARD }, () => (first ??= feetAtBall(driver, 0.03)[0]));
  expect(first).toBe(side);
});

test.each([
  ['turns 90° walking', false, towards(90)],
  ['turns 180° walking', false, towards(180)],
  ['stops walking', false, ZERO],
  ['turns 45° sprinting', true, towards(-45)],
  ['turns 90° sprinting', true, towards(-90)],
  ['turns 135° sprinting', true, towards(135)],
  ['turns 180° sprinting', true, towards(180)],
  ['stops sprinting', true, ZERO],
] as const)('keeps the ball when the player %s', async (_name, sprint, move) => {
  for (const moment of STRIDE_MOMENTS) {
    const driver = await createDribbler();
    driver.run(1 + moment, { move: FORWARD, sprint });
    driver.run(1.6, { move, sprint });
    expect(ballGap(driver)).toBeLessThan(1.4);
    expect(driver.player.state).toBe('balanced');
  }
});

test('waiting for the ball delays a sharp turn only briefly', async () => {
  const driver = await createDribbler();
  driver.run(1, { move: FORWARD, sprint: true });
  driver.run(0.9, { move: towards(90), sprint: true });
  const { x, z } = driver.body('pelvis').linearVelocity();
  expect(x).toBeGreaterThan(4);
  expect(Math.abs(z)).toBeLessThan(2);
});

test('a standing player traps a ball that rolls by', async () => {
  const driver = await createDribbler(vec3(0, 0, -4));
  driver.match.ball.body.setVelocity(vec3(0, 0, -5), ZERO);
  driver.run(2.5);
  expect(length(driver.ballVelocity)).toBeLessThan(0.3);
  expect(ballGap(driver)).toBeLessThan(1.2);
  expect(driver.player.state).toBe('balanced');
});

test('a standing player leaves a resting ball alone', async () => {
  const driver = await createDribbler();
  const before = driver.match.ball.body.position();
  driver.run(1.5);
  expect(distance(driver.match.ball.body.position(), before)).toBeLessThan(0.02);
});

test('the feet ignore the ball when dribbling is switched off', async () => {
  const driver = await createDribbler(vec3(0.45, 0, -7.6));
  driver.config.dribble.enabled = false;
  driver.run(1, { move: FORWARD });
  expect(length(driver.ballVelocity)).toBeLessThan(0.05);
});

test('the predicted roll matches the simulated ball', async () => {
  const driver = await MatchDriver.create({}, vec3(6, 0, -10));
  const { radius } = driver.config.ball;
  driver.run(0.2);
  driver.match.ball.body.setVelocity(vec3(0, 0, 5), vec3(5 / radius, 0, 0));
  const start = driver.match.ball.body.position().z;
  driver.run(0.8);
  const roll = new BallRoll(createBallTuning());
  expect(driver.match.ball.body.position().z - start).toBeCloseTo(roll.distance(5, 0.8), 1);
  expect(roll.distance(roll.speedToCover(2, 0.6), 0.6)).toBeCloseTo(2, 5);
  expect(roll.stoppingDistance(roll.speedToStopAfter(0.6))).toBeCloseTo(0.6, 1);
});

test.each([
  ['switches between W, A and D', [0, 90, 0, -90, 0, 90, -90, 0]],
  ['turns all the way round and back', [0, 135, -90, 180, 45, -135, 0, 180]],
])('a sprinting player who %s does not lose the ball', async (_name, ways) => {
  for (const moment of [0, 0.1, 0.2, 0.3, 0.4]) {
    const driver = await createDribbler();
    driver.run(0.8, { move: FORWARD, sprint: true });
    let furthest = 0;
    for (const way of ways) {
      driver.run(0.35 + moment, { move: towards(way), sprint: true }, () => (furthest = Math.max(furthest, ballGap(driver))));
    }
    expect(furthest).toBeLessThan(1.7);
  }
});

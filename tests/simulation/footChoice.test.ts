import { expect, test } from 'vitest';
import { UNIT_X, UNIT_Z, degrees, distance, dot, horizontal, rotate, rotationY, sub, vec3, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import { footOf, type Side } from '../../src/simulation/ragdoll/SkeletonDefinition';
import { MatchDriver } from '../support/matchDriver';

const TICK = 1 / 60;
const HOLD_TIMES = [0.1, 0.35, 0.6, 1.1];
/** Metres from the middle of the body within which either foot is the right one. */
const MIDDLE = 0.08;

const towards = (yaw: number): Vec3 => rotate(rotationY(yaw), UNIT_Z);

interface Shot {
  readonly foot: Side;
  /** Metres to the left of the player at which the ball has been met. */
  readonly ballSide: number;
  /** Metres that the ball has come towards the aim 0.3 s later. */
  readonly flown: number;
}

/** Holds the button and lets go. `null` if no foot has met the ball. */
const shoot = (driver: MatchDriver, hold: number, commandAt: (time: number) => Partial<PlayerCommand>): Shot | null => {
  for (let time = 0; time < hold + 1.2; time += TICK) {
    const command = commandAt(time);
    const ball = driver.match.ball.body.position();
    driver.run(TICK, { ...command, shoot: time < hold });
    if (!driver.match.characters[0]!.hasJustStruckBall) continue;
    const gapOf = (side: Side): number => distance(driver.body(footOf(side)).position(), ball);
    const foot = gapOf('left') < gapOf('right') ? 'left' : 'right';
    const left = rotate(rotationY(driver.player.heading), UNIT_X);
    const ballSide = dot(horizontal(sub(ball, driver.part('pelvis').position)), left);
    driver.run(0.3, command);
    const flight = sub(driver.match.ball.body.position(), ball);
    return { foot, ballSide, flown: dot(flight, towards(command.aimYaw ?? 0)) };
  }
  return null;
};

const expectRightFoot = (shot: Shot | null): void => {
  expect(shot).not.toBeNull();
  const { foot, ballSide, flown } = shot!;
  if (Math.abs(ballSide) > MIDDLE) expect(foot).toBe(ballSide > 0 ? 'left' : 'right');
  expect(flown).toBeGreaterThan(1.2);
};

test.each([
  ['left', 50],
  ['right', -50],
] as const)('who turns the camera to the %s while charging strikes with the foot on the side of the ball', async (_way, turn) => {
  for (const hold of HOLD_TIMES) {
    const driver = await MatchDriver.create({}, vec3(0, 0, 0.65));
    driver.run(0.5);
    const shot = shoot(driver, hold, (time) => ({ aimYaw: degrees(turn) * Math.min(1, time / hold) }));
    expectRightFoot(shot);
  }
});

test.each([
  ['the ball lies close to the feet', 0.15],
  ['the ball lies a small step away', 0.95],
])('a standing player meets the ball when %s', async (_name, gap) => {
  for (const side of [0.2, 0, -0.2]) {
    const driver = await MatchDriver.create({}, vec3(side, 0, gap));
    driver.run(0.5);
    expectRightFoot(shoot(driver, 0.3, () => ({ aimYaw: 0 })));
  }
});

test.each([
  ['to the left', 90],
  ['to the right', -90],
  ['diagonally backwards', 135],
])('a shot to the front connects while the player runs %s', async (_name, way) => {
  for (const hold of HOLD_TIMES) {
    const driver = await MatchDriver.create({}, rotate(rotationY(degrees(way)), vec3(0, 0, 0.6)));
    const running = { move: towards(degrees(way)), sprint: true, aimYaw: 0 };
    driver.run(0.9, running);
    expectRightFoot(shoot(driver, hold, () => running));
  }
});

test('who changes direction right after letting go still meets the ball', async () => {
  for (const moment of [0, 0.1, 0.2, 0.3]) {
    const driver = await MatchDriver.create({ position: vec3(0, 0, -15) }, vec3(0, 0, -14.4));
    driver.run(0.9 + moment, { move: UNIT_Z, sprint: true });
    const turned = towards(degrees(90));
    expectRightFoot(shoot(driver, 0.3, (time) => ({ move: time < 0.3 ? UNIT_Z : turned, sprint: true, aimYaw: 0 })));
  }
});

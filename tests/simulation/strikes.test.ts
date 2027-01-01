import { expect, test } from 'vitest';
import { distance, vec3, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import type { PartName } from '../../src/simulation/ragdoll/SkeletonDefinition';
import { MatchDriver } from '../support/matchDriver';
import { throwBall } from '../support/throwBall';

const TICK = 1 / 60;
/** Seconds that the ball is in the air. */
const FLIGHT = 1.1;
const SPRINT = { move: vec3(0, 0, 1), sprint: true };
const SHOOT = { shoot: true };
const HEAD = { head: true };

interface Cross {
  /** Where the ball would come past. */
  readonly target: Vec3;
  readonly from?: Vec3;
  readonly press: Partial<PlayerCommand>;
  /** Seconds before the ball arrives at which the button is pressed, and how long it is held. */
  readonly pressAt?: number;
  readonly hold?: number;
  /** Seconds before the ball arrives at which the player jumps. */
  readonly jumpAt?: number;
  readonly move?: Partial<PlayerCommand>;
}

interface Hit {
  readonly place: Vec3;
  readonly velocity: Vec3;
  /** The part of the body that was closest to the ball. */
  readonly part: PartName;
  readonly pelvisHeight: number;
}

const STRIKING_PARTS: readonly PartName[] = ['footL', 'footR', 'head'];

/** Throws a ball to the player, who tries to strike it. Tells every strike and every state on the way. */
const play = async (cross: Cross): Promise<{ driver: MatchDriver; hits: Hit[]; states: Set<string> }> => {
  const { target, from = vec3(1, 0.5, 9), press, pressAt = 0.55, hold = 0.1, jumpAt, move = {} } = cross;
  const driver = await MatchDriver.create();
  driver.run(0.5);
  throwBall(driver, from, target, FLIGHT);
  const ball = driver.match.ball.body;
  const hits: Hit[] = [];
  const states = new Set<string>();
  let contacts = driver.match.characters[0]!.ballContacts;
  for (let left = FLIGHT; left > -0.6; left -= TICK) {
    const isPressed = left <= pressAt && left > pressAt - hold;
    const isJumping = jumpAt !== undefined && Math.abs(left - jumpAt) < TICK / 2;
    driver.run(TICK, { ...move, ...(isPressed ? press : {}), jump: isJumping });
    states.add(driver.player.state);
    if (driver.match.characters[0]!.ballContacts === contacts) continue;
    contacts = driver.match.characters[0]!.ballContacts;
    const place = ball.position();
    const gapOf = (part: PartName): number => distance(driver.part(part).position, place);
    const [part] = [...STRIKING_PARTS].sort((a, b) => gapOf(a) - gapOf(b)) as [PartName];
    hits.push({ place, velocity: ball.linearVelocity(), part, pelvisHeight: driver.part('pelvis').position.y });
  }
  return { driver, hits, states };
};

const expectUp = (driver: MatchDriver): void => {
  driver.run(2.5);
  expect(driver.player.state).toBe('balanced');
  expect(driver.part('head').position.y).toBeGreaterThan(1.25);
};

test.each([
  ['left', 'footL', 0.22],
  ['right', 'footR', -0.22],
] as const)('the foot is chosen when the button is released: ball moves to the %s', async (_name, foot, x) => {
  const driver = await MatchDriver.create({}, vec3(-x, 0.14, 0.5));
  driver.run(0.5);
  driver.run(0.5, SHOOT);
  driver.match.resetBall(vec3(x, 0.14, 0.55));
  driver.run(0.15, SHOOT);
  driver.run(0.4, {}, () => {
    if (driver.ballVelocity.z < 6) return;
    const place = driver.match.ball.body.position();
    if (place.z > 1.2) return;
    const other = foot === 'footL' ? 'footR' : 'footL';
    expect(distance(driver.part(foot).position, place)).toBeLessThan(distance(driver.part(other).position, place));
  });
  expect(driver.ballVelocity.z).toBeGreaterThan(6);
});

test.each([
  ['in front, from the front', { target: vec3(-0.1, 0.8, 0.6) }, null],
  ['in front, from the side', { target: vec3(-0.1, 0.8, 0.6), from: vec3(8, 0.5, 2) }, null],
  ['beside the right hip', { target: vec3(-0.65, 0.85, 0.3) }, 'footR'],
  ['beside the left hip', { target: vec3(0.65, 0.85, 0.3) }, 'footL'],
  ['a step away', { target: vec3(-1.3, 0.8, 0.5) }, null],
  ['at a sprint', { target: vec3(0, 0.8, 5.9), from: vec3(5, 0.5, 13), move: SPRINT }, null],
] as const)('volleys a ball %s without letting it drop', async (_name, cross, foot) => {
  const { driver, hits, states } = await play({ ...cross, press: SHOOT });
  expect(hits).toHaveLength(1);
  const [hit] = hits as [Hit];
  expect(hit.place.y).toBeGreaterThan(0.45);
  expect(hit.velocity.z).toBeGreaterThan(11);
  expect(['footL', 'footR']).toContain(hit.part);
  if (foot) expect(hit.part).toBe(foot);
  expect(states).toEqual(new Set(['balanced']));
  expectUp(driver);
});

test('volleys a ball during a jump', async () => {
  const { driver, hits, states } = await play({
    target: vec3(-0.25, 1.3, 0.5),
    press: SHOOT,
    pressAt: 0.42,
    jumpAt: 0.42,
  });
  expect(hits).toHaveLength(1);
  expect(hits[0]!.place.y).toBeGreaterThan(1);
  expect(hits[0]!.velocity.z).toBeGreaterThan(11);
  expect(states.has('jumping')).toBe(true);
  expect(states.has('fallen')).toBe(false);
  expectUp(driver);
});

test('lobs a ball out of the air', async () => {
  const { hits } = await play({ target: vec3(-0.1, 0.8, 0.6), press: { lob: true } });
  expect(hits).toHaveLength(1);
  expect(hits[0]!.velocity.y).toBeGreaterThan(5);
  expect(hits[0]!.velocity.z).toBeGreaterThan(4);
});

test.each([
  ['from the ground', { pressAt: 0.7 }],
  ['after a jump', { pressAt: 0.5, jumpAt: 0.5 }],
  ['after a jump with the button held too long', { pressAt: 0.5, jumpAt: 0.5, hold: 1 }],
])('plays a ball overhead with a bicycle kick %s', async (_name, timing) => {
  const { driver, hits, states } = await play({ target: vec3(0, 2, 0), press: SHOOT, ...timing });
  expect(states.has('acrobatic')).toBe(true);
  expect(states.has('fallen')).toBe(false);
  expect(hits).toHaveLength(1);
  const [{ place, velocity, part, pelvisHeight }] = hits as [Hit];
  expect(['footL', 'footR']).toContain(part);
  expect(place.y).toBeGreaterThan(1.6);
  expect(place.y).toBeGreaterThan(pelvisHeight + 0.4);
  expect(velocity.z).toBeGreaterThan(11);
  expectUp(driver);
});

test.each([
  ['at head height', vec3(0, 1.65, 0.3), false],
  ['above the head', vec3(0, 2.05, 0.3), true],
])('F heads a ball %s', async (_name, target, needsJump) => {
  const { driver, hits, states } = await play({ target, press: HEAD, pressAt: 0.65 });
  expect(hits).toHaveLength(1);
  expect(hits[0]!.part).toBe('head');
  expect(hits[0]!.place.y).toBeGreaterThan(needsJump ? 1.85 : 1.45);
  expect(hits[0]!.velocity.z).toBeGreaterThan(6);
  expect(states.has('jumping')).toBe(needsJump);
  expect(states.has('fallen')).toBe(false);
  expectUp(driver);
});

test('the mouse button never uses the head', async () => {
  const { hits } = await play({ target: vec3(0, 1.65, 0.3), press: SHOOT, pressAt: 0.65 });
  expect(hits.map(({ part }) => part)).not.toContain('head');
});

test('a ball that never comes does not leave the player waiting', async () => {
  const driver = await MatchDriver.create();
  driver.run(0.5);
  driver.run(0.2, HEAD);
  driver.run(0.7);
  driver.run(1, SPRINT);
  expect(driver.player.state).toBe('balanced');
  expect(driver.part('pelvis').position.z).toBeGreaterThan(4);
});

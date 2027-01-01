import { describe, expect, test } from 'vitest';
import { createPossessionTuning } from '../../src/config/PossessionTuning';
import { distance, horizontal, length, normalize, sub, vec3, type Vec3 } from '../../src/shared/math';
import { BallAccess } from '../../src/simulation/character/BallAccess';
import type { RigidBody } from '../../src/simulation/physics/RigidBody';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import type { Team } from '../../src/simulation/Team';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

const TICK = 1 / 60;
const FORWARD = vec3(0, 0, 1);
const LEFT = vec3(1, 0, 0);
const OTHER = 'other';

const ballOf = (driver: MatchDriver): Vec3 => horizontal(driver.match.ball.body.position());
const ownerOf = (driver: MatchDriver): string | null => driver.match.possession.ownerId;
const other = (driver: MatchDriver) => driver.match.characters[1]!;

/** The player has the ball at their feet and somebody else stands `place` away from it. */
const withOwner = async (place: Vec3, team: Team = 'away'): Promise<MatchDriver> => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.6));
  driver.match.addCharacter({ id: OTHER, team, position: vec3(0, 0, -12), yaw: Math.PI });
  driver.run(0.6, { move: FORWARD });
  driver.run(0.5);
  const { x, z } = ballOf(driver);
  other(driver).shift(sub(vec3(x + place.x, 0, z + place.z), other(driver).position));
  driver.run(TICK);
  expect(ownerOf(driver)).toBe(PLAYER_ID);
  return driver;
};

/** Always straight to the ball. */
const press = (driver: MatchDriver): Partial<PlayerCommand> => {
  const way = sub(ballOf(driver), other(driver).position);
  return { move: length(way) > 0.15 ? normalize(way) : vec3(0, 0, 0), sprint: length(way) > 1.2 };
};

const play = (driver: MatchDriver, seconds: number, own: Partial<PlayerCommand>, rival: () => Partial<PlayerCommand>, onTick?: () => void) => {
  for (let i = 0; i < Math.round(seconds / TICK); i++) driver.runAll(TICK, { [PLAYER_ID]: own, [OTHER]: rival() }, onTick);
};

describe('the ball belongs to whoever plays it', () => {
  test.each([
    ['an opponent', 'away', { move: LEFT }, vec3(0, 0, 3)],
    ['an opponent from the side', 'away', { move: FORWARD }, vec3(3, 0, 1)],
    ['an opponent, off a player who stands', 'away', {}, vec3(1.5, 0, 2.5)],
    ['a team mate', 'home', { move: LEFT }, vec3(0, 0, 3)],
  ] as const)('%s who only runs to it cannot take it', async (_, team, own, place) => {
    const driver = await withOwner(place, team);
    let closest = Infinity;
    play(driver, 3, own, () => press(driver), () => {
      closest = Math.min(closest, distance(ballOf(driver), other(driver).position));
      expect(ownerOf(driver)).toBe(PLAYER_ID);
    });
    expect(closest).toBeLessThan(0.7);
    expect(other(driver).ballContacts).toBe(0);
  });

  test('a shot at a ball that somebody else has goes through the air', async () => {
    const driver = await withOwner(vec3(0, 0, 0.9));
    play(driver, 0.2, {}, () => ({ shoot: true, aimYaw: Math.PI }));
    play(driver, 0.6, {}, () => ({ aimYaw: Math.PI }), () => expect(length(driver.ballVelocity)).toBeLessThan(3));
    expect(other(driver).ballContacts).toBe(0);
    expect(ownerOf(driver)).toBe(PLAYER_ID);
  });

  test('a free ball belongs to the first one who touches it', async () => {
    const driver = await MatchDriver.create({}, vec3(0, 0, 4));
    expect(ownerOf(driver)).toBeNull();
    driver.run(2, { move: FORWARD });
    expect(ownerOf(driver)).toBe(PLAYER_ID);
    expect(driver.match.snapshot().owner).toBe(PLAYER_ID);
  });
});

describe('the ball changes hands', () => {
  test('with a tackle, and the loser cannot tackle back at once', async () => {
    const driver = await withOwner(vec3(0, 0, 0.9));
    play(driver, TICK, {}, () => ({ tackle: true }));
    let wonAfter = Infinity;
    for (let i = 1; i <= 30 && wonAfter === Infinity; i++) {
      play(driver, TICK, {}, () => ({}));
      if (other(driver).hasJustWonBall) wonAfter = i;
    }
    expect(wonAfter).toBeLessThan(30);
    expect(ownerOf(driver)).toBe(OTHER);
    const touches = driver.match.characters[0]!.ballContacts;
    play(driver, TICK, { tackle: true }, () => ({}));
    play(driver, driver.config.defence.tackle.lossTime - 0.1, {}, () => ({}));
    expect(driver.match.characters[0]!.ballContacts).toBe(touches);
  });

  test('a ball that has been shot belongs to nobody, and anybody can take it', async () => {
    const driver = await withOwner(vec3(0, 0, 7));
    driver.run(0.05, { shoot: true });
    let freeAfterShot = false;
    play(driver, 0.5, {}, () => ({}), () => (freeAfterShot ||= ownerOf(driver) === null));
    expect(freeAfterShot).toBe(true);
    play(driver, 3, {}, () => press(driver));
    expect(other(driver).ballContacts).toBeGreaterThan(0);
    expect(ownerOf(driver)).toBe(OTHER);
  });

  test('somebody who falls has lost it', async () => {
    const driver = await withOwner(vec3(0, 0, 4));
    driver.run(0.1, { dive: true });
    expect(ownerOf(driver)).toBeNull();
  });

  test('a ball that rolls too far away is free', async () => {
    const driver = await withOwner(vec3(0, 0, 9));
    const { x, z } = driver.match.characters[0]!.position;
    driver.match.ball.placeAt(vec3(x + driver.config.possession.range - 0.1, 0, z));
    driver.run(TICK);
    expect(ownerOf(driver)).toBe(PLAYER_ID);
    driver.match.ball.placeAt(vec3(x + driver.config.possession.range + 0.1, 0, z));
    driver.run(TICK);
    expect(ownerOf(driver)).toBeNull();
  });

  test('a slide that hits it knocks it away', async () => {
    const driver = await withOwner(vec3(0, 0, 5));
    for (let i = 0; i < 120 && distance(ballOf(driver), other(driver).position) > 1.9; i++) {
      play(driver, TICK, {}, () => press(driver));
    }
    play(driver, TICK, {}, () => ({ ...press(driver), slide: true }));
    let isFree = false;
    play(driver, 0.9, {}, () => ({}), () => (isFree ||= ownerOf(driver) === null));
    expect(isFree).toBe(true);
  });

  test('somebody who leaves the match leaves the ball behind', async () => {
    const driver = await withOwner(vec3(0, 0, 1.5));
    driver.match.removeCharacter(PLAYER_ID);
    driver.runAll(TICK, {});
    expect(ownerOf(driver)).toBeNull();
  });
});

describe('access to the ball', () => {
  const tuning = createPossessionTuning();
  const ballAt = (y: number): RigidBody => ({ position: () => vec3(0, y, 0) }) as RigidBody;

  test('only a tackle gets at a ball of somebody else, but one in the air is open to everybody', () => {
    const access = new BallAccess(tuning);
    expect(access.allows('shot', ballAt(0.1))).toBe(true);
    access.deny(true);
    expect(access.allows('shot', ballAt(0.1))).toBe(false);
    expect(access.allows('tackle', ballAt(0.1))).toBe(true);
    expect(access.allows('header', ballAt(1.7))).toBe(true);
  });

  test('whoever has just lost it has to wait before they tackle', () => {
    const access = new BallAccess(tuning);
    access.deny(true);
    access.lose(0.8);
    access.advance(0.7);
    expect(access.allows('tackle', ballAt(0.1))).toBe(false);
    access.deny(false);
    expect(access.isDenied).toBe(true);
    access.deny(true);
    access.advance(0.2);
    expect(access.allows('tackle', ballAt(0.1))).toBe(true);
  });
});

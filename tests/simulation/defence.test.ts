import { describe, expect, test } from 'vitest';
import { distance, dot, horizontal, length, normalize, rotate, rotationY, sub, vec3, type Vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

const TICK = 1 / 60;
const FORWARD = vec3(0, 0, 1);
const BACK = vec3(0, 0, -1);
const LEFT = vec3(1, 0, 0);
const DEFEND = { defend: true };

const speedOf = (driver: MatchDriver): number => length(horizontal(driver.body('pelvis').linearVelocity()));
const ballOf = (driver: MatchDriver): Vec3 => horizontal(driver.match.ball.body.position());

/** 1 = the player looks exactly at the ball. */
const attention = (driver: MatchDriver): number => {
  const look = rotate(rotationY(driver.player.heading), FORWARD);
  return dot(look, normalize(sub(ballOf(driver), horizontal(driver.part('pelvis').position))));
};

describe('the defensive stance', () => {
  test('is low and wide, and ends when the key is let go', async () => {
    const driver = await MatchDriver.create({}, vec3(0, 0, 8));
    driver.run(0.5);
    const upright = driver.part('pelvis').position.y;
    const gap = distance(driver.part('footL').position, driver.part('footR').position);
    driver.run(0.6, DEFEND);
    expect(driver.part('pelvis').position.y).toBeLessThan(upright - 0.1);
    expect(distance(driver.part('footL').position, driver.part('footR').position)).toBeGreaterThan(gap + 0.1);
    driver.run(0.6);
    expect(driver.part('pelvis').position.y).toBeGreaterThan(upright - 0.03);
  });

  test.each([
    ['to the side', LEFT],
    ['backwards', BACK],
    ['forwards', FORWARD],
  ])('keeps the ball in front while moving %s', async (_, move) => {
    const driver = await MatchDriver.create({}, vec3(0, 0, 9));
    driver.run(0.6, { ...DEFEND, move });
    driver.run(1, { ...DEFEND, move }, () => {
      expect(attention(driver)).toBeGreaterThan(0.95);
      expect(driver.player.state).toBe('balanced');
    });
    expect(speedOf(driver)).toBeGreaterThan(2.5);
    expect(speedOf(driver)).toBeLessThan(3.5);
  });

  test('follows a ball that somebody takes past', async () => {
    const driver = await MatchDriver.create({}, vec3(-4, 0, 4));
    driver.run(0.5, DEFEND);
    driver.match.ball.body.setVelocity(vec3(5, 0, 0), vec3(0, 0, 0));
    driver.run(1, DEFEND, () => expect(attention(driver)).toBeGreaterThan(0.85));
  });

  test.each([
    ['stands upright', {}, 'fallen'],
    ['is down in the stance', DEFEND, 'balanced'],
  ])('somebody at full pace runs into a defender who %s', async (_, command: Partial<PlayerCommand>, state) => {
    const driver = await MatchDriver.create({}, vec3(0, 0, -9));
    driver.match.addCharacter({ id: 'runner', team: 'away', position: vec3(0, 0, 9), yaw: Math.PI });
    const states = new Set<string>();
    driver.runAll(2, { [PLAYER_ID]: command, runner: { move: BACK, sprint: true } }, () => {
      states.add(driver.player.state);
    });
    expect(states.has('fallen')).toBe(state === 'fallen');
  });
});

/** An opponent who dribbles past the player, until the ball is close enough for a tackle. */
const dribblePast = async (offset: number, sprint: boolean, own: Partial<PlayerCommand> = DEFEND): Promise<MatchDriver> => {
  const driver = await MatchDriver.create({}, vec3(offset, 0, 9.3));
  driver.match.addCharacter({ id: 'opponent', team: 'away', position: vec3(offset, 0, 10), yaw: Math.PI });
  const reach = sprint ? 1.7 : 1.3;
  for (let i = 0; i < 300 && length(ballOf(driver)) > reach; i++) {
    driver.runAll(TICK, { [PLAYER_ID]: own, opponent: { move: BACK, sprint } });
  }
  return driver;
};

describe('a standing tackle', () => {
  test.each([
    [0, false],
    [0.4, false],
    [-0.7, false],
    [0, true],
    [0.7, true],
    [-0.4, true],
  ])('takes the ball off an opponent (%f m aside, sprint %s)', async (offset, sprint) => {
    const driver = await dribblePast(offset, sprint);
    const [player, opponent] = driver.match.characters;
    const attack = { opponent: { move: BACK, sprint } };
    let wonAfter = -1;
    let touchesOfOpponent = 0;
    driver.runAll(TICK, { [PLAYER_ID]: { ...DEFEND, tackle: true }, ...attack });
    for (let i = 1; i <= 24 && wonAfter < 0; i++) {
      driver.runAll(TICK, { [PLAYER_ID]: DEFEND, ...attack });
      if (!player!.hasJustWonBall) continue;
      wonAfter = i;
      touchesOfOpponent = opponent!.ballContacts;
    }
    expect(wonAfter).toBeGreaterThan(0);
    // The ball leaves the way of the opponent and the tackler gets it.
    driver.runAll(0.25, { [PLAYER_ID]: {}, ...attack });
    const touches = player!.ballContacts;
    for (let i = 0; i < 90; i++) {
      const way = normalize(sub(ballOf(driver), player!.position));
      driver.runAll(TICK, { [PLAYER_ID]: { move: way, sprint: true }, ...attack });
    }
    expect(player!.ballContacts).toBeGreaterThan(touches);
    expect(opponent!.ballContacts).toBe(touchesOfOpponent);
    expect(driver.player.state).toBe('balanced');
  });

  test('sends the ball to where the player wants to go, but not into the opponent', async () => {
    const driver = await dribblePast(0, false);
    const attack = { opponent: { move: BACK } };
    driver.runAll(TICK, { [PLAYER_ID]: { tackle: true, move: LEFT }, ...attack });
    driver.runAll(0.3, { [PLAYER_ID]: { move: LEFT }, ...attack });
    expect(driver.ballVelocity.x).toBeGreaterThan(3);

    const other = await dribblePast(0, false);
    other.runAll(TICK, { [PLAYER_ID]: { tackle: true, move: FORWARD }, ...attack });
    other.runAll(0.3, { [PLAYER_ID]: { move: FORWARD }, ...attack });
    expect(Math.abs(other.ballVelocity.x)).toBeGreaterThan(2);
  });

  test('a lunge reaches a ball that is further away than any touch', async () => {
    const driver = await MatchDriver.create({}, vec3(0, 0, 1.3));
    driver.run(0.4);
    expect(driver.match.characters[0]!.ballContacts).toBe(0);
    driver.run(TICK, { tackle: true });
    driver.run(0.6);
    expect(driver.match.characters[0]!.ballContacts).toBeGreaterThan(0);
  });

  test.each([
    ['there is no ball', vec3(0, 0, 4)],
    ['the ball is behind', vec3(0, 0, -2)],
  ])('misses when %s, and the player goes on', async (_, ball) => {
    const driver = await MatchDriver.create({}, ball);
    driver.run(0.5);
    const before = ballOf(driver);
    driver.run(TICK, { tackle: true });
    let reach = 0;
    driver.run(0.5, {}, () => {
      const pelvis = driver.part('pelvis').position;
      for (const foot of ['footL', 'footR'] as const) {
        reach = Math.max(reach, distance(horizontal(driver.part(foot).position), horizontal(pelvis)));
      }
    });
    expect(reach).toBeGreaterThan(0.5);
    expect(distance(ballOf(driver), before)).toBeLessThan(0.01);
    driver.run(0.8, { move: LEFT });
    expect(speedOf(driver)).toBeGreaterThan(2.3);
    expect(driver.player.state).toBe('balanced');
  });

  test('does not happen in the air', async () => {
    const driver = await MatchDriver.create({}, vec3(0, 0, 0.9));
    driver.run(0.4);
    driver.run(TICK, { jump: true });
    driver.run(0.25);
    driver.run(TICK, { tackle: true });
    driver.run(0.2, {}, () => expect(driver.match.characters[0]!.hasJustWonBall).toBe(false));
  });

  test('a team mate keeps the ball', async () => {
    const driver = await MatchDriver.create({}, vec3(0, 0, 1));
    driver.match.addCharacter({ id: 'mate', team: 'home', position: vec3(0, 0, 1.8), yaw: Math.PI });
    driver.run(0.3);
    driver.run(TICK, { tackle: true });
    let lowest = 1;
    driver.run(0.5, {}, () => (lowest = Math.min(lowest, driver.characterOf('mate').balance)));
    expect(lowest).toBeGreaterThan(0.8);
  });
});

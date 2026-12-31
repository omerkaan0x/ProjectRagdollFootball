import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { ZERO, vec3 } from '../../src/shared/math';
import { createMatch } from '../../src/simulation/createMatch';
import { loadJolt } from '../../src/simulation/physics/jolt/JoltModule';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

test('finished matches give their memory back', async () => {
  const jolt = await loadJolt();
  const playAndDispose = async (): Promise<number> => {
    const match = await createMatch(createGameConfig(), [{ id: 'a', team: 'home', position: ZERO, yaw: 0 }]);
    for (let i = 0; i < 5; i++) match.step(new Map());
    match.dispose();
    return jolt.JoltInterface.prototype.sGetFreeMemory();
  };
  for (let i = 0; i < 2; i++) await playAndDispose();
  const before = await playAndDispose();
  for (let i = 0; i < 10; i++) await playAndDispose();
  const leakedPerMatch = (before - (await playAndDispose())) / 11;
  expect(leakedPerMatch).toBeLessThan(64 * 1024);
});

test('players who leave give their memory back', async () => {
  const jolt = await loadJolt();
  const match = await createMatch(createGameConfig());
  onTestFinished(() => match.dispose());
  const joinAndLeave = (): number => {
    match.addCharacter({ id: 'guest', team: 'home', position: ZERO, yaw: 0 });
    for (let i = 0; i < 5; i++) match.step(new Map());
    match.removeCharacter('guest');
    match.step(new Map());
    return jolt.JoltInterface.prototype.sGetFreeMemory();
  };
  for (let i = 0; i < 3; i++) joinAndLeave();
  const before = joinAndLeave();
  for (let i = 0; i < 40; i++) joinAndLeave();
  expect((before - joinAndLeave()) / 41).toBeLessThan(1024);
});

test('a player can leave while the ball is at their feet', async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0, 0.6));
  const { match } = driver;
  match.addCharacter({ id: 'other', team: 'away', position: vec3(6, 0, 0), yaw: 0 });
  driver.run(0.5, { move: vec3(0, 0, 1) });
  match.removeCharacter(PLAYER_ID);
  driver.run(1);
  const { characters, ball } = match.snapshot();
  expect(characters.map(({ id }) => id)).toEqual(['other']);
  expect(characters[0]!.state).toBe('balanced');
  expect(Number.isFinite(ball.position.z)).toBe(true);
});

test('the same player cannot join twice', async () => {
  const { match } = await MatchDriver.create();
  const spawn = { id: PLAYER_ID, team: 'home', position: ZERO, yaw: 0 } as const;
  expect(() => match.addCharacter(spawn)).toThrow(/already/);
});

test('a restart clears the score and keeps the players', async () => {
  const driver = await MatchDriver.create({}, vec3(0, 0.3, 18));
  driver.match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  driver.run(0.6);
  expect(driver.match.snapshot().score.home).toBe(1);
  driver.match.restart();
  const { score, celebrating, ball, characters } = driver.match.snapshot();
  expect(score).toEqual({ home: 0, away: 0 });
  expect(celebrating).toBeNull();
  expect(Math.abs(ball.position.z)).toBeLessThan(0.01);
  expect(characters).toHaveLength(1);
});

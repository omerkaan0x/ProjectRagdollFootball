import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { ZERO, distance, horizontal, length, vec3, type Vec3 } from '../../src/shared/math';
import { createMatch } from '../../src/simulation/createMatch';
import type { MatchSimulation } from '../../src/simulation/MatchSimulation';
import { loadJolt } from '../../src/simulation/physics/jolt/JoltModule';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { PART_NAMES, type PartName } from '../../src/simulation/ragdoll/SkeletonDefinition';
import type { CharacterSnapshot } from '../../src/simulation/SimulationSnapshot';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

const placeOf = ({ parts }: CharacterSnapshot): Vec3 => horizontal(parts[0]!.position);

/** Out of the way of the ball, which flies along the middle. */
const ASIDE = { position: vec3(7, 0, 3), yaw: 1 };

const shootAtGoal = ({ ball }: MatchSimulation): void => {
  ball.placeAt(vec3(0, 0.3, 18));
  ball.body.setVelocity(vec3(0, 0, 15), ZERO);
};

/** Lets the home team score and stops right after the kick-off. */
const playUntilKickOff = (driver: MatchDriver, commands: Parameters<MatchDriver['runAll']>[1] = {}): void => {
  shootAtGoal(driver.match);
  const { kickOffs } = driver.match.snapshot();
  for (let i = 0; i < 300 && driver.match.snapshot().kickOffs === kickOffs; i++) driver.runAll(driver.match.dt, commands);
  expect(driver.match.snapshot().kickOffs).toBe(kickOffs + 1);
};

test('after a goal everybody is back in their own half, facing the other goal, and the ball in the centre', async () => {
  const driver = await MatchDriver.create(ASIDE);
  driver.match.addCharacter({ id: 'other', team: 'away', position: vec3(-7, 0, -3), yaw: 2 });
  playUntilKickOff(driver, { [PLAYER_ID]: { move: vec3(0, 0, -1), sprint: true } });
  const { characters, ball, score, celebrating } = driver.match.snapshot();
  expect(score).toEqual({ home: 1, away: 0 });
  expect(celebrating).toBeNull();
  expect(length(horizontal(ball.position))).toBeLessThan(0.01);
  expect(distance(placeOf(characters[0]!), vec3(0, 0, -4))).toBeLessThan(0.05);
  expect(distance(placeOf(characters[1]!), vec3(0, 0, 4))).toBeLessThan(0.05);
  expect(characters.map(({ heading }) => heading)).toEqual([0, Math.PI]);
});

test('whoever lies on the ground at the kick-off stands again and can play at once', async () => {
  const driver = await MatchDriver.create(ASIDE);
  shootAtGoal(driver.match);
  driver.run(2.2);
  driver.run(driver.match.dt, { dive: true });
  driver.run(0.3);
  expect(driver.player.state).toBe('fallen');
  while (driver.match.isCelebrating) driver.run(driver.match.dt);
  expect(driver.player).toMatchObject({ state: 'balanced', balance: 1, shotPower: 0 });
  driver.run(1, { move: vec3(-1, 0, 0) });
  expect(driver.player.state).toBe('balanced');
  expect(placeOf(driver.player).x).toBeLessThan(-1.5);
});

test('nobody appears with spread arms', async () => {
  const driver = await MatchDriver.create(ASIDE);
  driver.run(1);
  const reachOf = (name: PartName): number => driver.part(name).position.y - driver.part('chest').position.y;
  const standing = PART_NAMES.map(reachOf);
  playUntilKickOff(driver);
  PART_NAMES.map(reachOf).forEach((reach, index) => expect(Math.abs(reach - standing[index]!)).toBeLessThan(0.04));
});

test('players of one team never get the same place, wherever they came in', async () => {
  const driver = await MatchDriver.create(ASIDE);
  for (const id of ['second', 'third']) driver.match.addCharacter({ id, team: 'home', ...ASIDE, position: vec3(-7, 0, id.length) });
  playUntilKickOff(driver);
  const places = driver.match.snapshot().characters.map(placeOf);
  places.forEach((place, index) => {
    expect(place.z).toBeLessThan(-3);
    places.slice(index + 1).forEach((other) => expect(distance(place, other)).toBeGreaterThan(3));
  });
  driver.run(1);
  expect(driver.match.snapshot().characters.map(({ state }) => state)).toEqual(['balanced', 'balanced', 'balanced']);
});

test('a match can have places of its own', async () => {
  const home = { position: vec3(5, 0, -2), yaw: 0.5 };
  const match = await createMatch(createGameConfig(), [{ id: 'a', team: 'home', ...home }], () => home);
  onTestFinished(() => match.dispose());
  shootAtGoal(match);
  const walk = new Map([['a', { ...IDLE_COMMAND, move: vec3(-1, 0, 0) }]]);
  while (match.snapshot().kickOffs === 0) match.step(walk);
  const [player] = match.snapshot().characters;
  expect(distance(placeOf(player!), home.position)).toBeLessThan(0.05);
  expect(player!.heading).toBe(0.5);
});

test('a new ball during the celebration leaves everybody where they are', async () => {
  const driver = await MatchDriver.create(ASIDE);
  shootAtGoal(driver.match);
  driver.run(1);
  expect(driver.match.isCelebrating).toBe(true);
  driver.match.resetBall(vec3(3, 0, 3));
  driver.run(3);
  expect(driver.match.snapshot().kickOffs).toBe(0);
  expect(distance(placeOf(driver.player), ASIDE.position)).toBeLessThan(0.1);
});

test('the old bodies give their memory back', async () => {
  const jolt = await loadJolt();
  const driver = await MatchDriver.create(ASIDE);
  const playOn = (): number => {
    playUntilKickOff(driver);
    return jolt.JoltInterface.prototype.sGetFreeMemory();
  };
  for (let i = 0; i < 3; i++) playOn();
  const before = playOn();
  for (let i = 0; i < 12; i++) playOn();
  expect((before - playOn()) / 13).toBeLessThan(1024);
});

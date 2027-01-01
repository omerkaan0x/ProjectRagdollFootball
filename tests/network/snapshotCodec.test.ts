import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { ByteReader } from '../../src/network/codec/ByteReader';
import { ByteWriter } from '../../src/network/codec/ByteWriter';
import { readAngle, readRotation, writeAngle, writeRotation } from '../../src/network/codec/quantize';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { conjugate, distance, multiply, normalizeQuat, quat, vec3, type Quat } from '../../src/shared/math';
import type { CharacterStateName } from '../../src/simulation/character/states/CharacterState';
import { createMatch } from '../../src/simulation/createMatch';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';

const codec = new SnapshotCodec(footballerSkeleton);

const degreesBetween = (a: Quat, b: Quat): number => {
  const { x, y, z } = multiply(conjugate(a), b);
  return (2 * Math.asin(Math.min(1, Math.hypot(x, y, z))) * 180) / Math.PI;
};

/** All of them: the compiler complains when one is missing. */
const STATES: Readonly<Record<CharacterStateName, true>> = {
  balanced: true,
  jumping: true,
  sliding: true,
  acrobatic: true,
  fallen: true,
  gettingUp: true,
  emoting: true,
};

/** Six players who run, shoot, jump and fall. */
const playWildMatch = async (onSnapshot: (snapshot: ReturnType<typeof codec.decode>) => void) => {
  const spawns = [0, 1, 2, 3, 4, 5].map((index) => ({
    id: String(index + 1),
    team: index % 2 ? ('away' as const) : ('home' as const),
    position: vec3((index - 2.5) * 1.2, 0, index % 2 ? 1.5 : -1.5),
    yaw: index % 2 ? Math.PI : 0,
  }));
  const match = await createMatch(createGameConfig(), spawns);
  onTestFinished(() => match.dispose());
  for (let tick = 0; tick < 240; tick++) {
    const commands = spawns.map(({ id, yaw }, index) => {
      const move = vec3(Math.sin(tick / 40 + index), 0, Math.cos(yaw) * 0.8);
      const command = { ...IDLE_COMMAND, move, aimYaw: yaw, sprint: index < 3, shoot: tick % 60 < 40 };
      return [id, { ...command, jump: tick === 50 + index * 9, slide: index === 1 && tick === 150, dive: index === 4 && tick === 170 }] as const;
    });
    match.step(new Map(commands));
    if (tick % 5 === 0) onSnapshot(match.snapshot());
  }
};

test.each(Object.keys(STATES) as CharacterStateName[])('keeps the state "%s"', async (state) => {
  const match = await createMatch(createGameConfig(), [{ id: '1', team: 'home', position: vec3(0, 0, 0), yaw: 0 }]);
  onTestFinished(() => match.dispose());
  const snapshot = match.snapshot();
  const characters = snapshot.characters.map((character) => ({ ...character, state }));
  expect(codec.decode(codec.encode({ ...snapshot, characters })).characters[0]!.state).toBe(state);
});

test('a kick-off can be told from the one before', async () => {
  const match = await createMatch(createGameConfig());
  onTestFinished(() => match.dispose());
  const told = [1, 2, 255, 256].map((kickOffs) => codec.decode(codec.encode({ ...match.snapshot(), kickOffs })).kickOffs);
  expect(told).toEqual([1, 2, 255, 0]);
});

test('tells who has the ball', async () => {
  const spawnAt = (id: string, x: number) => ({ id, team: 'home' as const, position: vec3(x, 0, 0), yaw: 0 });
  const match = await createMatch(createGameConfig(), [spawnAt('first', 0), spawnAt('second', 3)]);
  onTestFinished(() => match.dispose());
  const told = ['first', 'second', null, 'gone'].map((owner) => codec.decode(codec.encode({ ...match.snapshot(), owner })).owner);
  expect(told).toEqual(['first', 'second', null, null]);
});

test('a decoded match looks the same as the original', async () => {
  const states = new Set<string>();
  let worstAngle = 0;
  let worstPelvis = 0;
  let worstPart = 0;
  await playWildMatch((original) => {
    const decoded = codec.decode(codec.encode(original));
    const { characters, ball, ...rest } = decoded;
    const { tick, owner, score, celebrating, kickOffs } = original;
    expect(rest).toEqual({ tick, owner, score, celebrating, kickOffs });
    expect(distance(ball.position, original.ball.position)).toBeLessThan(0.002);
    expect(distance(ball.velocity, original.ball.velocity)).toBeLessThan(0.02);
    expect(distance(ball.spin, original.ball.spin)).toBeLessThan(0.02);
    expect(characters).toHaveLength(original.characters.length);
    characters.forEach((character, index) => {
      const source = original.characters[index]!;
      states.add(character.state);
      expect([character.id, character.team, character.state]).toEqual([source.id, source.team, source.state]);
      expect(character.balance).toBeCloseTo(source.balance, 1);
      expect(character.shotPower).toBeCloseTo(source.shotPower, 1);
      expect(Math.cos(character.heading - source.heading)).toBeGreaterThan(0.99999);
      expect(Math.cos((character.stride - source.stride) * 2 * Math.PI)).toBeGreaterThan(0.99999);
      worstPelvis = Math.max(worstPelvis, distance(character.parts[0]!.position, source.parts[0]!.position));
      character.parts.forEach((part, partIndex) => {
        worstAngle = Math.max(worstAngle, degreesBetween(part.rotation, source.parts[partIndex]!.rotation));
        worstPart = Math.max(worstPart, distance(part.position, source.parts[partIndex]!.position));
      });
    });
  });
  expect(states.size).toBeGreaterThanOrEqual(3);
  expect(worstPelvis).toBeLessThan(0.001);
  expect(worstAngle).toBeLessThan(0.3);
  expect(worstPart).toBeLessThan(0.05);
});

test('three against three fit into half a kilobyte', async () => {
  let largest = 0;
  await playWildMatch((snapshot) => (largest = Math.max(largest, codec.encode(snapshot).byteLength)));
  expect(largest).toBeLessThan(512);
});

test('every part of the pitch fits into the range of positions', () => {
  const { length, width, margin, fenceHeight, goal } = createGameConfig().pitch;
  const furthest = Math.max(length / 2 + margin + goal.depth, width / 2 + margin, fenceHeight);
  expect(furthest).toBeLessThan(32);
});

test.each([
  [quat(0, 0, 0, 1)],
  [quat(0, 0, 0, -1)],
  [quat(1, 0, 0, 0)],
  [quat(0, -1, 0, 0)],
  [quat(0.5, -0.5, 0.5, -0.5)],
  [quat(Math.SQRT1_2, 0, -Math.SQRT1_2, 0)],
  [normalizeQuat(quat(0.1, -0.9, 0.4, 0.2))],
])('packs the rotation %j', (rotation) => {
  const writer = new ByteWriter();
  writeRotation(writer, rotation);
  const bytes = writer.finish();
  expect(bytes).toHaveLength(4);
  expect(degreesBetween(readRotation(new ByteReader(bytes)), rotation)).toBeLessThan(0.3);
});

test.each([[0], [Math.PI], [-Math.PI + 1e-9], [-1.5], [7]])('packs the angle %d', (angle) => {
  const writer = new ByteWriter();
  writeAngle(writer, angle);
  expect(Math.cos(readAngle(new ByteReader(writer.finish())) - angle)).toBeGreaterThan(0.9999999);
});

test('refuses data of a server with another format', () => {
  expect(() => codec.decode(new Uint8Array([99, 0, 0, 0, 0]))).toThrow(/format 99/);
});

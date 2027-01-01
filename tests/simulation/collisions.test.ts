import { expect, test } from 'vitest';
import { length, scale, vec3, type Vec3 } from '../../src/shared/math';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);
const BACK = vec3(0, 0, -1);
/** Extra metres of run-up, so that the players meet at different moments of the stride. */
const RUN_UPS = [0, 0.4, 0.8, 1.2, 1.6];
/** Metres after which a sprinter is at full pace. */
const LONG_RUN = 8.5;

interface Actor {
  readonly position: Vec3;
  /** Direction in which the player runs all the time. Without it the player stands still. */
  readonly move?: Vec3;
  readonly sprint?: boolean;
  readonly yaw?: number;
}

/** Lets everybody run for a while and tells who has fallen, in the order of the actors. */
const whoFalls = async (actors: readonly Actor[], ball?: Vec3): Promise<boolean[]> => {
  const [first, ...others] = actors.map(({ position, move, yaw }, index) => ({
    id: index === 0 ? PLAYER_ID : `other${index}`,
    team: index === 0 ? ('home' as const) : ('away' as const),
    position,
    yaw: yaw ?? (move ? Math.atan2(move.x, move.z) : Math.PI),
  }));
  const driver = await MatchDriver.create(first, ball);
  others.forEach((spawn) => driver.match.addCharacter(spawn));
  const ids = [first!, ...others].map(({ id }) => id);
  const commands = Object.fromEntries(
    actors.map(({ move, sprint = false }, index) => [
      ids[index]!,
      move ? { move: scale(move, 1 / length(move)), sprint } : {},
    ]),
  );
  const fallen = new Set<string>();
  driver.runAll(2.5, commands, () =>
    ids.filter((id) => driver.characterOf(id).state === 'fallen').forEach((id) => fallen.add(id)),
  );
  return ids.map((id) => fallen.has(id));
};

const expectFalls = async (
  actorsAfter: (runUp: number) => readonly Actor[],
  falls: readonly boolean[],
  ballAfter: (runUp: number) => Vec3 | undefined = () => undefined,
): Promise<void> => {
  for (const runUp of RUN_UPS) {
    expect(await whoFalls(actorsAfter(runUp), ballAfter(runUp)), `run-up +${runUp} m`).toEqual(falls);
  }
};

test.each([0, 0.2, 0.4])('walking into somebody knocks nobody over (%f m off centre)', async (offset) => {
  await expectFalls(
    (runUp) => [{ position: vec3(0, 0, -2 - runUp), move: FORWARD }, { position: vec3(offset, 0, 0) }],
    [false, false],
  );
});

test('two players who walk into each other stay up', async () => {
  await expectFalls(
    (runUp) => [
      { position: vec3(0, 0, -1.5 - runUp), move: FORWARD },
      { position: vec3(0, 0, 1.5 + runUp), move: BACK },
    ],
    [false, false],
  );
});

test.each([0.4, 0.5])('brushing past somebody at a sprint knocks nobody over (%f m off centre)', async (offset) => {
  await expectFalls(
    (runUp) => [{ position: vec3(0, 0, -5 - runUp), move: FORWARD, sprint: true }, { position: vec3(offset, 0, 0) }],
    [false, false],
  );
});

test.each([0.15, 0.35])('sprinting shoulder to shoulder knocks nobody over (steering in by %f)', async (inwards) => {
  await expectFalls(
    (runUp) => [
      { position: vec3(-4 * inwards, 0, -5 - runUp / 4), move: vec3(inwards, 0, 1), sprint: true },
      { position: vec3(4 * inwards, 0, -5), move: vec3(-inwards, 0, 1), sprint: true },
    ],
    [false, false],
  );
});

test.each([
  ['the front', Math.PI],
  ['the side', Math.PI / 2],
  ['behind', 0],
])('sprinting straight into somebody from %s after a long run knocks both over', async (_name, yaw) => {
  await expectFalls(
    (runUp) => [{ position: vec3(0, 0, -LONG_RUN - runUp), move: FORWARD, sprint: true }, { position: vec3(0, 0, 0), yaw }],
    [true, true],
  );
});

test.each([1, 2, 3, 4])('a short sprint of %i m into somebody knocks nobody over', async (distance) => {
  await expectFalls(
    (runUp) => [
      { position: vec3(0, 0, -distance - runUp), move: FORWARD, sprint: true },
      { position: vec3(0, 0, 0) },
    ],
    [false, false],
  );
});

test('two players who have just started to sprint towards each other stay up', async () => {
  await expectFalls(
    (runUp) => [
      { position: vec3(0, 0, -2 - runUp / 2), move: FORWARD, sprint: true },
      { position: vec3(0, 0, 2 + runUp / 2), move: BACK, sprint: true },
    ],
    [false, false],
  );
});

test.each([
  [0, true],
  [0.15, true],
  [0.4, false],
  [0.5, false],
])('dribbling at a sprint into somebody %f m off centre knocks both over: %s', async (offset, falls) => {
  await expectFalls(
    (runUp) => [
      { position: vec3(0, 0, -LONG_RUN - runUp), move: FORWARD, sprint: true },
      { position: vec3(offset, 0, 0) },
    ],
    [falls, falls],
    (runUp) => vec3(0, 0.12, 0.8 - LONG_RUN - runUp),
  );
});

test('catching up with somebody who walks the same way knocks nobody over', async () => {
  await expectFalls(
    (runUp) => [
      { position: vec3(0, 0, -5 - runUp), move: FORWARD, sprint: true },
      { position: vec3(0, 0, 0), move: FORWARD },
    ],
    [false, false],
  );
});

test('two sprinters who meet head-on after a long run both fall', async () => {
  await expectFalls(
    (runUp) => [
      { position: vec3(0, 0, -LONG_RUN - runUp), move: FORWARD, sprint: true },
      { position: vec3(0, 0, LONG_RUN), move: BACK, sprint: true },
    ],
    [true, true],
  );
});

test('sprinting into the boards ends on the ground', async () => {
  await expectFalls((runUp) => [{ position: vec3(6 - runUp, 0, 0), move: vec3(1, 0, 0), sprint: true }], [true]);
});

test('walking into the boards or running along them does not', async () => {
  await expectFalls((runUp) => [{ position: vec3(12 - runUp, 0, 0), move: vec3(1, 0, 0) }], [false]);
  await expectFalls(
    (runUp) => [{ position: vec3(12.5, 0, -5 - runUp), move: vec3(0.35, 0, 1), sprint: true }],
    [false],
  );
});

test('somebody who is stuck between two players falls, even if they only walk', async () => {
  for (const runUp of RUN_UPS) {
    const falls = await whoFalls([
      { position: vec3(0, 0, 0) },
      { position: vec3(0, 0, -1.5 - runUp), move: FORWARD },
      { position: vec3(0, 0, 1.5), move: BACK },
    ]);
    expect(falls[0], `run-up +${runUp} m`).toBe(true);
  }
});

test('somebody who is pressed against the boards falls, but not by standing there', async () => {
  const cornered = { position: vec3(14.2, 0, 0), yaw: -Math.PI / 2 };
  await expectFalls((runUp) => [cornered, { position: vec3(12 - runUp, 0, 0), move: vec3(1, 0, 0) }], [true, false]);
  expect(await whoFalls([cornered, { position: vec3(12, 0, 0) }])).toEqual([false, false]);
});

test('a player between two others who stand still is not stuck', async () => {
  const falls = await whoFalls([
    { position: vec3(0, 0, 0) },
    { position: vec3(0, 0, -0.45), yaw: 0 },
    { position: vec3(0, 0, 0.45) },
  ]);
  expect(falls).toEqual([false, false, false]);
});

test.each([
  ['turning around', BACK],
  ['turning aside', vec3(1, 0, 0)],
  ['stopping', vec3(0, 0, 0)],
])('%s at a sprint never costs balance, not even after a jump', async (_name, change) => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -6) });
  const expectSteady = (): void => expect(driver.player.balance).toBe(1);
  driver.run(1, { move: FORWARD, sprint: true });
  driver.run(0.6, { move: change, sprint: true }, expectSteady);
  driver.run(0.6, { move: FORWARD, sprint: true }, expectSteady);
  driver.run(1 / 60, { move: FORWARD, sprint: true, jump: true }, expectSteady);
  driver.run(1.2, { move: change, sprint: true }, expectSteady);
});

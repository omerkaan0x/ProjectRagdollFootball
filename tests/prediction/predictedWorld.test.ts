import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import type { Runner } from '../../src/prediction/OtherBody';
import { PredictedWorld } from '../../src/prediction/PredictedWorld';
import { ZERO, add, distance, horizontal, scale, vec3, type Vec3 } from '../../src/shared/math';
import { createField } from '../../src/simulation/createField';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import type { CharacterSnapshot } from '../../src/simulation/SimulationSnapshot';

const TICK = 1 / 60;
const config = createGameConfig();

/** The own player stands at 0, and the ball lies at `ball`. */
const open = async (ball: Vec3): Promise<PredictedWorld> => {
  const world = new PredictedWorld(await createField(config), config, footballerSkeleton, 6);
  onTestFinished(() => world.dispose());
  world.enter({ id: 'me', team: 'home', position: ZERO, yaw: 0 }, ZERO);
  world.placeBall(vec3(ball.x, config.ball.radius, ball.z), ZERO, ZERO);
  return world;
};

const placeOf = ({ parts }: CharacterSnapshot): Vec3 => horizontal(parts[0]!.position);

/** Where the body of somebody else really is. */
const bodyOf = (world: PredictedWorld): Vec3 => horizontal(world['others'].get('other')!['ragdoll'].part('pelvis').position());

/** Somebody in the pose of `model` who has run with `velocity` from `start`. */
const runner = (model: CharacterSnapshot, start: Vec3, velocity: Vec3, seconds: number): Runner => {
  const place = add(start, scale(velocity, seconds));
  const way = add(place, scale(placeOf(model), -1));
  return { id: 'other', parts: model.parts.map((part) => ({ ...part, position: add(part.position, way) })), velocity };
};

/** Lets somebody run with `velocity` from `start`, and calls `look` after every tick with where they should be. */
const letRun = (world: PredictedWorld, start: Vec3, velocity: Vec3, seconds: number, look: (place: Vec3) => void): void => {
  const model = world.player!.snapshot();
  for (let tick = 1; tick <= Math.round(seconds / TICK); tick++) {
    const other = runner(model, start, velocity, tick * TICK);
    world.step(IDLE_COMMAND, [other]);
    look(horizontal(other.parts[0]!.position));
  }
};

test('the body of somebody who runs is where they should be, neither behind nor ahead', async () => {
  const world = await open(vec3(0, 0, -5));
  const gaps: number[] = [];
  letRun(world, vec3(-3, 0, 2), vec3(6, 0, 0), 1, (place) => {
    gaps.push(distance(bodyOf(world), place));
  });
  expect(Math.max(...gaps)).toBeLessThan(0.02);
});

test('the legs of somebody else leave the ball alone, because only the server knows when they meet it', async () => {
  const world = await open(vec3(0, 0, 2));
  letRun(world, vec3(-3, 0, 2), vec3(6, 0, 0), 1, () => undefined);
  expect(distance(horizontal(world.ball.position), vec3(0, 0, 2))).toBeLessThan(0.02);
});

test.each([2, 12])('somebody is known to be at the ball, also when it is %d metres away', async (away) => {
  const world = await open(vec3(0, 0, away));
  const gaps: number[] = [];
  letRun(world, vec3(-3, 0, away), vec3(6, 0, 0), 1, (place) => {
    if (world.otherWithin(0.45)) gaps.push(distance(place, vec3(0, 0, away)));
  });
  expect(gaps.length).toBeGreaterThan(4);
  expect(Math.max(...gaps)).toBeLessThan(0.5);
});

test('who runs into the own player gets stuck there and pushes them a little, as on the server', async () => {
  const world = await open(vec3(0, 0, -5));
  let closest = Infinity;
  letRun(world, vec3(-2, 0, 0), vec3(5, 0, 0), 0.6, () => {
    const gap = distance(bodyOf(world), placeOf(world.player!.snapshot()));
    closest = Math.min(closest, gap);
  });
  expect(closest).toBeGreaterThan(0.2);
  expect(placeOf(world.player!.snapshot()).x).toBeGreaterThan(0.05);
});

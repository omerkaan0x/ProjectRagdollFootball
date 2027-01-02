import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import type { BallState } from '../../src/prediction/BallState';
import { PredictedBall } from '../../src/prediction/PredictedBall';
import { PredictedWorld } from '../../src/prediction/PredictedWorld';
import { ZERO, distance, sub, vec3, type Vec3 } from '../../src/shared/math';
import { createField } from '../../src/simulation/createField';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';

const TICK = 1 / 60;
const config = createGameConfig();
const { radius } = config.ball;

const at = (x: number, z: number, velocity: Vec3 = ZERO): BallState => ({ position: vec3(x, radius, z), velocity, spin: ZERO });

/** A ball on an empty pitch, and the commands that have been carried out with it. */
class Pitch {
  readonly ball: PredictedBall;
  private sequence = 0;

  private constructor(readonly world: PredictedWorld) {
    this.ball = new PredictedBall(0.35, world);
  }

  static async open(start: BallState): Promise<Pitch> {
    const world = new PredictedWorld(await createField(config), config, footballerSkeleton, 3);
    onTestFinished(() => world.dispose());
    const pitch = new Pitch(world);
    pitch.place(start);
    return pitch;
  }

  /** Tells where the picture was after each of the commands. */
  run(commands: number): Vec3[] {
    return Array.from({ length: commands }, () => {
      this.world.step(IDLE_COMMAND, []);
      this.ball.advance(++this.sequence, TICK);
      return this.ball.picture.at(1)!;
    });
  }

  place({ position, velocity, spin }: BallState): void {
    this.world.placeBall(position, velocity, spin);
  }
}

test('what the server tells about the past is carried on into the present', async () => {
  const pitch = await Pitch.open(at(0, 0, vec3(0, 0, 5)));
  pitch.run(20);
  const before = pitch.world.ball;
  const then = pitch.ball.stateAfter(10)!;
  pitch.ball.agreeWith(10, { ...then, position: sub(then.position, vec3(0.3, 0, 0)) }, true);
  const { position, velocity } = pitch.world.ball;
  expect(distance(position, sub(before.position, vec3(0.3, 0, 0)))).toBeLessThan(0.05);
  expect(distance(velocity, before.velocity)).toBeLessThan(0.3);
  // The next answer finds nothing to correct any more.
  expect(pitch.ball.stateAfter(15)!.position.x).toBeCloseTo(-0.3, 1);
});

/** A rolling ball that is struck to the side with command 16. The server tells about command 10 and had it 5 cm further left. */
const strike = async (couldBeTouched: boolean): Promise<BallState> => {
  const pitch = await Pitch.open(at(0, 0, vec3(0, 0, 3)));
  pitch.run(15);
  pitch.place({ ...pitch.world.ball, velocity: vec3(9, 0, 0) });
  pitch.run(5);
  const then = pitch.ball.stateAfter(10)!;
  pitch.ball.agreeWith(10, { ...then, position: sub(then.position, vec3(0.05, 0, 0)) }, couldBeTouched);
  return pitch.world.ball;
};

test('a touch that the server cannot know about yet is kept', async () => {
  const { position, velocity } = await strike(true);
  expect(velocity.x).toBeGreaterThan(8);
  expect(position.x).toBeGreaterThan(0.6);
});

test('a touch that was not possible has never happened', async () => {
  const { position, velocity } = await strike(false);
  expect(velocity.x).toBeCloseTo(0);
  expect(velocity.z).toBeGreaterThan(1);
  expect(position.x).toBeCloseTo(-0.05);
});

test('a ball that is carried on gets neither into the ground nor behind the boards', async () => {
  const side = config.pitch.width / 2 + config.pitch.margin;
  const pitch = await Pitch.open(at(0, 0));
  pitch.run(20);
  pitch.ball.agreeWith(1, { position: vec3(side - 1, 0.6, 0), velocity: vec3(12, -3, 0), spin: ZERO }, true);
  const { position, velocity } = pitch.world.ball;
  expect(position.y).toBeGreaterThan(radius - 0.01);
  expect(position.x).toBeLessThan(side);
  expect(velocity.x).toBeLessThan(0);
});

test('the picture of a stopped shot turns round at once and glides to its place without a jump', async () => {
  const pitch = await Pitch.open(at(0, 0, vec3(0, 0, 12)));
  const shot = pitch.run(20);
  // Somebody has met the ball with command 12 and sent it back.
  const met = pitch.ball.stateAfter(12)!;
  pitch.ball.agreeWith(12, { ...met, velocity: vec3(-4, 0, -4) }, true);
  const back = pitch.run(60);
  const furthest = shot.at(-1)!.z;
  expect(Math.max(...back.map(({ z }) => z))).toBeLessThanOrEqual(furthest);
  [shot.at(-1)!, ...back].slice(1).forEach((place, i) => {
    expect(distance(place, [shot.at(-1)!, ...back][i]!)).toBeLessThan(0.2);
  });
  expect(distance(back.at(-1)!, pitch.world.ball.position)).toBeLessThan(0.05);
});

test('a ball that has been put somewhere is shown there at once', async () => {
  const pitch = await Pitch.open(at(8, 8));
  pitch.run(5);
  pitch.ball.startFrom(at(0, 0), 3);
  expect(distance(pitch.run(1)[0]!, vec3(0, radius, 0))).toBeLessThan(0.02);
});

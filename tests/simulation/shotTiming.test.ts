import { expect, test } from 'vitest';
import { lerp, vec3 } from '../../src/shared/math';
import { MatchDriver } from '../support/matchDriver';

const FORWARD = vec3(0, 0, 1);
const STRIDE_MOMENTS = [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.49];

/** Share of shots that leave the boot at the speed promised by the power bar. */
const hitRate = async (sprint: boolean, holdTime: number): Promise<number> => {
  let hits = 0;
  for (const moment of STRIDE_MOMENTS) {
    const driver = await MatchDriver.create({ position: vec3(0, 0, -18) }, vec3(0, 0, -17.4));
    const running = { move: FORWARD, sprint };
    driver.run(1 + moment, running);
    driver.run(holdTime, { ...running, shoot: true });
    let peak = 0;
    driver.run(0.5, running, () => (peak = Math.max(peak, driver.ballVelocity.z)));
    const { ground, chargeTime, aimAssist } = driver.config.kick;
    const { shot } = ground;
    const promised = lerp(shot.minSpeed, shot.maxSpeed, Math.min(1, holdTime / chargeTime));
    if (peak > promised * aimAssist * 0.93) hits++;
  }
  return hits / STRIDE_MOMENTS.length;
};

// At a sprint a tap is slower than the running foot itself, so only charged shots can be told apart there.
test.each([
  ['a tap while walking', false, 0.05],
  ['a short charge while walking', false, 0.25],
  ['a long charge while walking', false, 0.5],
  ['a short charge while sprinting', true, 0.25],
  ['a long charge while sprinting', true, 0.5],
])('%s connects at any moment of the stride', async (_name, sprint, holdTime) => {
  expect(await hitRate(sprint, holdTime)).toBeGreaterThanOrEqual(0.875);
});

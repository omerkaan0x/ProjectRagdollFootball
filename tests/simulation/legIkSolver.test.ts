import { expect, test } from 'vitest';
import { add, distance, multiply, rotate, rotationX, rotationY, rotationZ, vec3 } from '../../src/shared/math';
import { LegIkSolver } from '../../src/simulation/character/motion/LegIkSolver';
import { footballerLeg as leg } from '../../src/simulation/ragdoll/footballerSkeleton';

test.each([
  ['standing', vec3(0.1, 0.105, 0), 0],
  ['stride forward', vec3(0.1, 0.12, 0.22), 0.4],
  ['kick height', vec3(0.05, 0.5, 0.5), -1.2],
  ['behind', vec3(0.12, 0.4, -0.35), 2.8],
])('puts the ankle on the target: %s', (_name, position, heading) => {
  const pelvis = {
    position: vec3(3, 0.86, -2),
    rotation: multiply(rotationY(heading + 0.1), multiply(rotationX(0.12), rotationZ(0.08))),
  };
  const { hip, knee } = new LegIkSolver(leg).solve('left', { position, pitch: 0 }, pelvis, heading);

  const thigh = multiply(pelvis.rotation, hip);
  const shin = multiply(thigh, knee);
  const hipPosition = add(pelvis.position, rotate(pelvis.rotation, leg.hipOffset));
  const kneePosition = add(hipPosition, rotate(thigh, vec3(0, -leg.upperLength, 0)));
  const ankle = add(kneePosition, rotate(shin, vec3(0, -leg.lowerLength, 0)));
  const target = add(vec3(3, 0, -2), rotate(rotationY(heading), position));
  expect(distance(ankle, target)).toBeLessThan(0.005);
});

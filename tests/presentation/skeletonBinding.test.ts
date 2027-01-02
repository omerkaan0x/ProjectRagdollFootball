import { Quaternion, Vector3, type Object3D } from 'three';
import { expect, test } from 'vitest';
import { joinParts } from '../../src/presentation/views/joinParts';
import { SkeletonBinding } from '../../src/presentation/views/SkeletonBinding';
import { IDENTITY, add, multiply, rotate, rotationX, rotationY, vec3, type Quat, type Transform, type Vec3 } from '../../src/shared/math';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import { PART_NAMES, type PartName } from '../../src/simulation/ragdoll/SkeletonDefinition';
import { loadFootballer } from '../support/loadFootballer';

/** The whole body in its T-pose, turned around the feet and put somewhere. Single parts can be bent on top of that. */
const pose = (place: Vec3, turn: Quat, bent: Partial<Record<PartName, Quat>> = {}): Transform[] =>
  PART_NAMES.map((name) => ({
    position: add(place, rotate(turn, footballerSkeleton.parts[name].origin)),
    rotation: multiply(turn, bent[name] ?? IDENTITY),
  }));

const open = async () => {
  const model = joinParts(await loadFootballer());
  const before = new Map<string, { place: Vector3; rotation: Quaternion }>();
  const bone = (name: string): Object3D => model.getObjectByName(name)!;
  const look = (name: string) => {
    model.updateMatrixWorld(true);
    return { place: bone(name).getWorldPosition(new Vector3()), rotation: bone(name).getWorldQuaternion(new Quaternion()) };
  };
  for (const name of ['Hips', 'Head', 'Foot_L', 'Foot_R', 'Hand_R']) before.set(name, look(name));
  return { binding: new SkeletonBinding(model, footballerSkeleton), look, before };
};

test('in the T-pose the model looks as it was made', async () => {
  const { binding, look, before } = await open();
  binding.apply(pose(vec3(0, 0, 0), IDENTITY));
  before.forEach(({ place, rotation }, name) => {
    expect(look(name).place.distanceTo(place)).toBeLessThan(1e-4);
    expect(look(name).rotation.angleTo(rotation)).toBeLessThan(1e-3);
  });
});

test('the whole model goes where the body is and turns with it', async () => {
  const { binding, look, before } = await open();
  binding.apply(pose(vec3(3, 0, -2), rotationY(Math.PI / 2)));
  before.forEach(({ place }, name) => {
    // A quarter turn to the left takes z to x and x to -z.
    const expected = new Vector3(3 + place.z, place.y, -2 - place.x);
    expect(look(name).place.distanceTo(expected)).toBeLessThan(1e-4);
  });
});

test('a bent leg moves the foot, and nothing else moves with it', async () => {
  const { binding, look, before } = await open();
  binding.apply(pose(vec3(0, 0, 0), IDENTITY, { lowerLegL: rotationX(1), footL: rotationX(1) }));
  expect(look('Foot_L').place.distanceTo(before.get('Foot_L')!.place)).toBeGreaterThan(0.2);
  expect(look('Foot_L').rotation.angleTo(before.get('Foot_L')!.rotation)).toBeCloseTo(1);
  for (const name of ['Hips', 'Head', 'Foot_R', 'Hand_R']) {
    expect(look(name).place.distanceTo(before.get(name)!.place)).toBeLessThan(1e-4);
  }
});

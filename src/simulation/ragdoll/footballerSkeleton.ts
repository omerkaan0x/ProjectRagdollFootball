import {
  IDENTITY,
  UNIT_X,
  UNIT_Y,
  UNIT_Z,
  add,
  degrees,
  distance,
  fromUnitVectors,
  multiply,
  normalize,
  rotationX,
  rotationY,
  rotationZ,
  scale,
  sub,
  vec3,
  type Vec3,
} from '../../shared/math';
import type { PlacedShape } from '../physics/Shape';
import type {
  BootShape,
  JointDefinition,
  LegMeasurements,
  MuscleDefinition,
  PartDefinition,
  PartName,
  Side,
  SkeletonDefinition,
} from './SkeletonDefinition';

// Joint positions measured from assets-source/models/characters/footballer/Footballer.blend.
const PELVIS = vec3(0, 0.905, -0.004);
const SPINE = vec3(0, 1.01, -0.002);
const CHEST = vec3(0, 1.155, -0.002);
const NECK = vec3(0, 1.455, -0.006);

const mirror = (v: Vec3, side: Side): Vec3 => (side === 'left' ? v : vec3(-v.x, v.y, v.z));

const SHOULDER = vec3(0.188, 1.385, -0.002);
const ELBOW = vec3(0.43, 1.364, -0.004);
const FINGERTIPS = vec3(0.84, 1.355, 0);
const HIP = vec3(0.1, 0.865, -0.004);
const KNEE = vec3(0.111, 0.505, 0.002);
const ANKLE = vec3(0.115, 0.105, -0.01);

const muscle = (stiffness: number, damping: number, maxTorque: number): MuscleDefinition => ({
  stiffness,
  damping,
  maxTorque,
});

/** Capsule between two T-pose points, expressed relative to the body origin. */
const capsuleBetween = (origin: Vec3, from: Vec3, to: Vec3, radius: number): PlacedShape => ({
  shape: { kind: 'capsule', radius, halfHeight: Math.max(0.01, distance(from, to) / 2 - radius) },
  offset: sub(scale(add(from, to), 0.5), origin),
  rotation: fromUnitVectors(UNIT_Y, normalize(sub(to, from))),
});

const spinalJoint = (
  parent: PartName,
  twist: number,
  swing: number,
  jointMuscle: MuscleDefinition,
): JointDefinition => ({
  parent,
  twistAxis: UNIT_Y,
  planeAxis: UNIT_Z,
  limitCentre: IDENTITY,
  twistMin: -degrees(twist),
  twistMax: degrees(twist),
  planeSwing: degrees(swing),
  normalSwing: degrees(swing),
  muscle: jointMuscle,
});

const upperArm = (side: Side): PartDefinition => {
  const sign = side === 'left' ? 1 : -1;
  const origin = mirror(SHOULDER, side);
  return {
    origin,
    mass: 2.4,
    friction: 0.6,
    collider: capsuleBetween(origin, origin, mirror(ELBOW, side), 0.055),
    joint: {
      parent: 'chest',
      twistAxis: scale(UNIT_X, sign),
      planeAxis: UNIT_Y,
      limitCentre: multiply(rotationY(-sign * degrees(20)), rotationZ(-sign * degrees(35))),
      twistMin: -degrees(100),
      twistMax: degrees(100),
      planeSwing: degrees(100),
      normalSwing: degrees(90),
      muscle: muscle(90, 9, 110),
    },
  };
};

const lowerArm = (side: Side): PartDefinition => {
  const sign = side === 'left' ? 1 : -1;
  const origin = mirror(ELBOW, side);
  return {
    origin,
    mass: 1.8,
    friction: 0.6,
    collider: capsuleBetween(origin, origin, mirror(FINGERTIPS, side), 0.045),
    joint: {
      parent: side === 'left' ? 'upperArmL' : 'upperArmR',
      twistAxis: scale(UNIT_Y, -sign),
      planeAxis: UNIT_Z,
      limitCentre: IDENTITY,
      twistMin: degrees(-3),
      twistMax: degrees(140),
      planeSwing: degrees(6),
      normalSwing: degrees(6),
      muscle: muscle(50, 4, 70),
    },
  };
};

const upperLeg = (side: Side): PartDefinition => {
  const origin = mirror(HIP, side);
  return {
    origin,
    mass: 8,
    friction: 0.5,
    collider: capsuleBetween(origin, origin, mirror(KNEE, side), 0.08),
    joint: {
      parent: 'pelvis',
      twistAxis: scale(UNIT_Y, -1),
      planeAxis: UNIT_Z,
      limitCentre: rotationX(-degrees(35)),
      twistMin: -degrees(40),
      twistMax: degrees(40),
      planeSwing: degrees(80),
      normalSwing: degrees(50),
      muscle: muscle(900, 45, 520),
    },
  };
};

const lowerLeg = (side: Side): PartDefinition => {
  const origin = mirror(KNEE, side);
  return {
    origin,
    mass: 4,
    friction: 0.5,
    collider: capsuleBetween(origin, origin, mirror(ANKLE, side), 0.06),
    joint: {
      parent: side === 'left' ? 'upperLegL' : 'upperLegR',
      twistAxis: UNIT_X,
      planeAxis: UNIT_Z,
      limitCentre: IDENTITY,
      twistMin: degrees(-2),
      twistMax: degrees(145),
      planeSwing: degrees(4),
      normalSwing: degrees(4),
      muscle: muscle(700, 30, 420),
    },
  };
};

export const footballerBoot: BootShape = {
  halfExtents: vec3(0.05, 0.045, 0.13),
  offset: vec3(0, 0.045 - ANKLE.y, 0.05),
};

const foot = (side: Side): PartDefinition => ({
  origin: mirror(ANKLE, side),
  mass: 1.6,
  friction: 0.9,
  collider: {
    shape: { kind: 'box', halfExtents: footballerBoot.halfExtents },
    offset: footballerBoot.offset,
    rotation: IDENTITY,
  },
  joint: {
    parent: side === 'left' ? 'lowerLegL' : 'lowerLegR',
    twistAxis: UNIT_X,
    planeAxis: UNIT_Z,
    limitCentre: IDENTITY,
    twistMin: degrees(-40),
    twistMax: degrees(55),
    planeSwing: degrees(15),
    normalSwing: degrees(15),
    muscle: muscle(420, 14, 260),
  },
});

export const footballerSkeleton: SkeletonDefinition = {
  parts: {
    pelvis: {
      origin: PELVIS,
      mass: 12,
      friction: 0.5,
      collider: capsuleBetween(PELVIS, vec3(-0.165, 0.9, 0), vec3(0.165, 0.9, 0), 0.105),
      joint: null,
    },
    spine: {
      origin: SPINE,
      mass: 8,
      friction: 0.5,
      collider: capsuleBetween(SPINE, vec3(-0.15, 1.08, 0), vec3(0.15, 1.08, 0), 0.095),
      joint: spinalJoint('pelvis', 25, 30, muscle(1100, 60, 480)),
    },
    chest: {
      origin: CHEST,
      mass: 16,
      friction: 0.5,
      collider: {
        shape: { kind: 'box', halfExtents: vec3(0.16, 0.13, 0.1) },
        offset: vec3(0, 0.15, 0),
        rotation: IDENTITY,
      },
      joint: spinalJoint('spine', 25, 30, muscle(1100, 60, 480)),
    },
    head: {
      origin: NECK,
      mass: 5,
      friction: 0.5,
      collider: capsuleBetween(NECK, vec3(0, 1.5, 0), vec3(0, 1.8, 0), 0.115),
      joint: spinalJoint('chest', 65, 40, muscle(130, 9, 90)),
    },
    upperArmL: upperArm('left'),
    lowerArmL: lowerArm('left'),
    upperArmR: upperArm('right'),
    lowerArmR: lowerArm('right'),
    upperLegL: upperLeg('left'),
    lowerLegL: lowerLeg('left'),
    footL: foot('left'),
    upperLegR: upperLeg('right'),
    lowerLegR: lowerLeg('right'),
    footR: foot('right'),
  },
  selfCollisions: [
    ['lowerArmL', 'spine'],
    ['lowerArmL', 'head'],
    ['lowerArmR', 'spine'],
    ['lowerArmR', 'head'],
    ['lowerArmL', 'lowerArmR'],
  ],
};

export const footballerLeg: LegMeasurements = {
  hipOffset: sub(HIP, PELVIS),
  upperLength: distance(HIP, KNEE),
  lowerLength: distance(KNEE, ANKLE),
  ankleHeight: ANKLE.y,
};

export const FOOTBALLER_PELVIS_HEIGHT = PELVIS.y;

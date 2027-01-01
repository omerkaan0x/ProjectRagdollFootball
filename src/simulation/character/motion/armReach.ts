import { add, clamp, cross, dot, fromBasis, length, normalize, rotationY, scale, sub, vec3, type Vec3 } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { MotionFrame } from './MotionFrame';

/** Metres from the shoulder to the elbow and on to the palm. */
const UPPER_ARM = 0.243;
const FOREARM = 0.35;

/**
 * Puts a hand where it is wanted. Both vectors are in chest space, +X left, +Y towards the head, +Z to the front:
 * `target` starts at the shoulder, and `elbow` is the direction in which the elbow points away from the line to it.
 */
export const reachWithArm = (frame: MotionFrame, side: Side, target: Vec3, elbow: Vec3): void => {
  const reach = clamp(length(target), 0.17, UPPER_ARM + FOREARM - 0.005);
  const direction = normalize(target, vec3(0, -1, 0));
  const away = normalize(reject(elbow, direction), vec3(0, 0, -1));
  const shoulder = cornerBetween(UPPER_ARM, reach, FOREARM);
  const upperArm = add(scale(direction, Math.cos(shoulder)), scale(away, Math.sin(shoulder)));
  // In the T-pose the arm points to its side, and the elbow bends it to the front.
  const sign = side === 'left' ? 1 : -1;
  const x = scale(upperArm, sign);
  const z = normalize(reject(scale(away, -1), upperArm), vec3(0, 0, 1));
  const suffix = side === 'left' ? 'L' : 'R';
  frame.joints[`upperArm${suffix}`] = fromBasis(x, cross(z, x), z);
  frame.joints[`lowerArm${suffix}`] = rotationY(-sign * (Math.PI - cornerBetween(UPPER_ARM, FOREARM, reach)));
};

/** What is left of a vector without its share along `axis`. */
const reject = (vector: Vec3, axis: Vec3): Vec3 => sub(vector, scale(axis, dot(vector, axis)));

/** The corner of a triangle between two sides, opposite the third. */
const cornerBetween = (a: number, b: number, opposite: number): number =>
  Math.acos(clamp((a ** 2 + b ** 2 - opposite ** 2) / (2 * a * b), -1, 1));

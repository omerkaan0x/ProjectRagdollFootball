import { ZERO, add, cross, scale, sub } from '../../shared/math';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import { PART_NAMES } from '../ragdoll/SkeletonDefinition';
import type { Leap } from './strike/Strike';

/** Moves and spins every part as if the body was one piece, so that the joints are not strained. */
export const launch = (ragdoll: Ragdoll, { velocity, spin }: Leap): void => {
  const parts = PART_NAMES.map((name) => ragdoll.part(name));
  const weighted = parts.reduce((sum, part) => add(sum, scale(part.position(), part.mass)), ZERO);
  const middle = scale(weighted, 1 / ragdoll.mass);
  parts.forEach((part) => {
    const change = add(velocity, cross(spin, sub(part.position(), middle)));
    part.addImpulse(scale(change, part.mass));
  });
};

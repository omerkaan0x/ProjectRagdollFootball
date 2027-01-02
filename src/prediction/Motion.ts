import type { Vec3 } from '../shared/math';

/** Metres and metres per second. */
export interface Motion {
  readonly position: Vec3;
  readonly velocity: Vec3;
}

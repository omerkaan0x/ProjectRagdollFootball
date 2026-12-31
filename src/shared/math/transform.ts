import type { Quat } from './quat';
import type { Vec3 } from './vec3';

export interface Transform {
  readonly position: Vec3;
  readonly rotation: Quat;
}

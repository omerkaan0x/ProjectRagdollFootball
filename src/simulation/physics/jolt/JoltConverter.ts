import type Jolt from 'jolt-physics';
import { quat, vec3, type Quat, type Vec3 } from '../../../shared/math';
import type { JoltModule } from './JoltModule';

/**
 * Converts between plain values and WASM objects. The returned Jolt objects are reused, so pass them to
 * Jolt immediately and never keep a reference.
 */
export class JoltConverter {
  private readonly vectors: Jolt.Vec3[];
  private readonly position: Jolt.RVec3;
  private readonly quaternion: Jolt.Quat;
  private nextVector = 0;

  constructor(private readonly jolt: JoltModule) {
    this.vectors = Array.from({ length: 4 }, () => new jolt.Vec3(0, 0, 0));
    this.position = new jolt.RVec3(0, 0, 0);
    this.quaternion = new jolt.Quat(0, 0, 0, 1);
  }

  toVec3(v: Vec3): Jolt.Vec3 {
    const target = this.vectors[this.nextVector]!;
    this.nextVector = (this.nextVector + 1) % this.vectors.length;
    target.Set(v.x, v.y, v.z);
    return target;
  }

  toRVec3(v: Vec3): Jolt.RVec3 {
    this.position.Set(v.x, v.y, v.z);
    return this.position;
  }

  toQuat(q: Quat): Jolt.Quat {
    this.quaternion.Set(q.x, q.y, q.z, q.w);
    return this.quaternion;
  }

  fromVec3(v: Jolt.Vec3 | Jolt.RVec3): Vec3 {
    return vec3(v.GetX(), v.GetY(), v.GetZ());
  }

  fromQuat(q: Jolt.Quat): Quat {
    return quat(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  }

  dispose(): void {
    this.vectors.forEach((vector) => this.jolt.destroy(vector));
    this.jolt.destroy(this.position);
    this.jolt.destroy(this.quaternion);
  }
}

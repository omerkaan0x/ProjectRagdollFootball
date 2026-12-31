import { cross, dot, length, scale, vec3, type Vec3 } from './vec3';

export interface Quat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

export const quat = (x: number, y: number, z: number, w: number): Quat => ({ x, y, z, w });

export const IDENTITY: Quat = quat(0, 0, 0, 1);

/** Applies `b` first, then `a`. */
export const multiply = (a: Quat, b: Quat): Quat =>
  quat(
    a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  );

export const compose = (...rotations: readonly Quat[]): Quat => rotations.reduce(multiply, IDENTITY);

export const conjugate = (q: Quat): Quat => quat(-q.x, -q.y, -q.z, q.w);

export const normalizeQuat = (q: Quat): Quat => {
  const inverse = 1 / Math.hypot(q.x, q.y, q.z, q.w);
  return quat(q.x * inverse, q.y * inverse, q.z * inverse, q.w * inverse);
};

export const rotate = (q: Quat, v: Vec3): Vec3 => {
  const u = vec3(q.x, q.y, q.z);
  const t = scale(cross(u, v), 2);
  const c = cross(u, t);
  return vec3(v.x + q.w * t.x + c.x, v.y + q.w * t.y + c.y, v.z + q.w * t.z + c.z);
};

export const axisAngle = (axis: Vec3, angle: number): Quat => {
  const s = Math.sin(angle / 2) / (length(axis) || 1);
  return quat(axis.x * s, axis.y * s, axis.z * s, Math.cos(angle / 2));
};

export const rotationX = (angle: number): Quat => quat(Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));
export const rotationY = (angle: number): Quat => quat(0, Math.sin(angle / 2), 0, Math.cos(angle / 2));
export const rotationZ = (angle: number): Quat => quat(0, 0, Math.sin(angle / 2), Math.cos(angle / 2));

export const slerp = (a: Quat, b: Quat, t: number): Quat => {
  let cosine = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const sign = cosine < 0 ? -1 : 1;
  cosine *= sign;
  let wa = 1 - t;
  let wb = t;
  if (cosine < 0.9995) {
    const angle = Math.acos(cosine);
    const inverse = 1 / Math.sin(angle);
    wa = Math.sin(wa * angle) * inverse;
    wb = Math.sin(wb * angle) * inverse;
  }
  wb *= sign;
  return normalizeQuat(quat(a.x * wa + b.x * wb, a.y * wa + b.y * wb, a.z * wa + b.z * wb, a.w * wa + b.w * wb));
};

/** Rotation whose local axes map to the given orthonormal, right-handed basis. */
export const fromBasis = (x: Vec3, y: Vec3, z: Vec3): Quat => {
  const trace = x.x + y.y + z.z;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    return quat((y.z - z.y) * s, (z.x - x.z) * s, (x.y - y.x) * s, 0.25 / s);
  }
  if (x.x > y.y && x.x > z.z) {
    const s = 2 * Math.sqrt(1 + x.x - y.y - z.z);
    return quat(0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s);
  }
  if (y.y > z.z) {
    const s = 2 * Math.sqrt(1 + y.y - x.x - z.z);
    return quat((y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s, (z.x - x.z) / s);
  }
  const s = 2 * Math.sqrt(1 + z.z - x.x - y.y);
  return quat((z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s, (x.y - y.x) / s);
};

/** Shortest rotation between two unit vectors. */
export const fromUnitVectors = (from: Vec3, to: Vec3): Quat => {
  const c = cross(from, to);
  const w = 1 + dot(from, to);
  return w < 1e-6 ? axisAngle(Math.abs(from.x) > 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0), Math.PI) : normalizeQuat(quat(c.x, c.y, c.z, w));
};

/** Right-handed, Y up. Characters face +Z, so +X is their left. */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const vec3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

export const ZERO: Vec3 = vec3(0, 0, 0);
export const UNIT_X: Vec3 = vec3(1, 0, 0);
export const UNIT_Y: Vec3 = vec3(0, 1, 0);
export const UNIT_Z: Vec3 = vec3(0, 0, 1);

export const add = (a: Vec3, b: Vec3): Vec3 => vec3(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: Vec3, b: Vec3): Vec3 => vec3(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (v: Vec3, s: number): Vec3 => vec3(v.x * s, v.y * s, v.z * s);
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const length = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));
export const horizontal = (v: Vec3): Vec3 => vec3(v.x, 0, v.z);

export const normalize = (v: Vec3, fallback: Vec3 = ZERO): Vec3 => {
  const magnitude = length(v);
  return magnitude > 1e-6 ? scale(v, 1 / magnitude) : fallback;
};

export const clampLength = (v: Vec3, max: number): Vec3 => {
  const magnitude = length(v);
  return magnitude > max ? scale(v, max / magnitude) : v;
};

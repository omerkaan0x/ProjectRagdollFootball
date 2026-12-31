export const TAU = Math.PI * 2;

export const degrees = (value: number): number => (value * Math.PI) / 180;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

export const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const moveTowards = (from: number, to: number, maxDelta: number): number =>
  Math.abs(to - from) <= maxDelta ? to : from + Math.sign(to - from) * maxDelta;

/** Wraps an angle to (-PI, PI]. */
export const wrapAngle = (angle: number): number => {
  const wrapped = ((((angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return wrapped === -Math.PI ? Math.PI : wrapped;
};

/** Frame-rate independent smoothing factor. */
export const dampFactor = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

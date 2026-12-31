import type { Quat, Vec3 } from '../../shared/math';

export type Shape =
  | { readonly kind: 'box'; readonly halfExtents: Vec3 }
  /** Aligned with the local Y axis. */
  | { readonly kind: 'capsule'; readonly halfHeight: number; readonly radius: number }
  | { readonly kind: 'sphere'; readonly radius: number };

/** A shape placed relative to the origin of the body that owns it. */
export interface PlacedShape {
  readonly shape: Shape;
  readonly offset: Vec3;
  readonly rotation: Quat;
}

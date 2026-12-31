import type { LocomotionTuning } from '../../config/LocomotionTuning';
import { moveTowards, rotate, rotationY, wrapAngle, type Vec3 } from '../../shared/math';

export const yawOf = (direction: Vec3): number => Math.atan2(direction.x, direction.z);

/** The direction a player faces, kept separate from the wobbling pelvis. */
export class Heading {
  constructor(
    private readonly tuning: LocomotionTuning,
    private current: number,
  ) {}

  get yaw(): number {
    return this.current;
  }

  set(yaw: number): void {
    this.current = wrapAngle(yaw);
  }

  turnTowards(yaw: number, dt: number): void {
    const target = this.current + wrapAngle(yaw - this.current);
    this.current = wrapAngle(moveTowards(this.current, target, this.tuning.turnRate * dt));
  }

  toLocal(worldVector: Vec3): Vec3 {
    return rotate(rotationY(-this.current), worldVector);
  }
}

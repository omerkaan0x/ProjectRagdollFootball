import type { KickTuning } from '../../../config/KickTuning';
import {
  UNIT_Z,
  add,
  degrees,
  distance,
  lerp,
  lerpVec,
  rotate,
  rotationY,
  scale,
  vec3,
  type Vec3,
} from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import type { KickKind } from './KickController';

export interface Strike {
  readonly kind: KickKind;
  readonly foot: RigidBody;
  readonly power: number;
  readonly aimYaw: number;
  /** -1 (right) to 1 (left): sideways steering relative to the aim. */
  readonly curl: number;
}

const BOOT_CENTRE = vec3(0, -0.05, 0.08);

/** Turns a boot reaching the ball into a controlled shot or lob. */
export class BallStriker {
  constructor(
    private readonly tuning: KickTuning,
    private readonly ballRadius: number,
  ) {}

  /** Returns true when the boot was close enough and the ball has been launched. */
  tryStrike(ball: RigidBody, strike: Strike): boolean {
    const boot = add(strike.foot.position(), rotate(strike.foot.rotation(), BOOT_CENTRE));
    const gap = distance(boot, ball.position()) - this.ballRadius;
    if (gap > this.tuning.contactDistance) return false;
    ball.setVelocity(
      lerpVec(ball.linearVelocity(), this.launchVelocity(strike), this.tuning.aimAssist),
      vec3(0, -strike.curl * this.tuning.curlSpin, 0),
    );
    return true;
  }

  private launchVelocity({ kind, power, aimYaw }: Strike): Vec3 {
    const { minSpeed, maxSpeed, minLoft, maxLoft } = this.tuning[kind];
    const speed = lerp(minSpeed, maxSpeed, power);
    const loft = degrees(lerp(minLoft, maxLoft, power));
    const forward = rotate(rotationY(aimYaw), UNIT_Z);
    return add(scale(forward, Math.cos(loft) * speed), vec3(0, Math.sin(loft) * speed, 0));
  }
}

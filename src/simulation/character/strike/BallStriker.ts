import type { KickTuning, LaunchTuning } from '../../../config/KickTuning';
import { UNIT_Z, add, degrees, distance, lerp, lerpVec, rotate, rotationY, scale, vec3, type Vec3 } from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import type { StrikingSpot } from './StrikeTechnique';

export interface Launch {
  readonly tuning: LaunchTuning;
  readonly power: number;
  readonly aimYaw: number;
  /** -1 (right) to 1 (left): sideways steering relative to the aim. */
  readonly curl: number;
}

/** Turns a boot or head that reaches the ball into a controlled shot, lob or header. */
export class BallStriker {
  constructor(
    private readonly tuning: KickTuning,
    private readonly ballRadius: number,
  ) {}

  /** Returns true when the spot was close enough and the ball has been launched. */
  tryStrike(ball: RigidBody, part: RigidBody, { offset, reach }: StrikingSpot, launch: Launch): boolean {
    const spot = add(part.position(), rotate(part.rotation(), offset));
    if (distance(spot, ball.position()) - this.ballRadius > reach) return false;
    ball.setVelocity(
      lerpVec(ball.linearVelocity(), velocityOf(launch), this.tuning.aimAssist),
      vec3(0, -launch.curl * this.tuning.curlSpin, 0),
    );
    return true;
  }
}

const velocityOf = ({ tuning, power, aimYaw }: Launch): Vec3 => {
  const speed = lerp(tuning.minSpeed, tuning.maxSpeed, power);
  const loft = degrees(lerp(tuning.minLoft, tuning.maxLoft, power));
  const forward = rotate(rotationY(aimYaw), UNIT_Z);
  return add(scale(forward, Math.cos(loft) * speed), vec3(0, Math.sin(loft) * speed, 0));
};

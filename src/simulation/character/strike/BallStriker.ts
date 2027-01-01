import type { KickTuning, LaunchTuning } from '../../../config/KickTuning';
import {
  UNIT_Z,
  add,
  clampLength,
  degrees,
  distance,
  horizontal,
  length,
  lerp,
  lerpVec,
  rotate,
  rotationY,
  scale,
  sub,
  vec3,
  type Vec3,
} from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import type { StrikingSpot } from './StrikeTechnique';

/** Metres by which a ball may lie beside the best place and still get past the own legs. */
const MAX_MISPLACEMENT = 0.25;

export interface Launch {
  readonly tuning: LaunchTuning;
  readonly power: number;
  readonly aimYaw: number;
  /** -1 (right) to 1 (left): sideways steering relative to the aim. */
  readonly curl: number;
}

/** Lets a boot or the head that reaches the ball send it to where the player aims. */
export class BallStriker {
  constructor(
    private readonly tuning: KickTuning,
    private readonly ballRadius: number,
  ) {}

  reaches(ball: RigidBody, part: RigidBody, { offset, reach }: StrikingSpot): boolean {
    const spot = add(part.position(), rotate(part.rotation(), offset));
    return distance(spot, ball.position()) - this.ballRadius <= reach;
  }

  /** Moves a ball that lies elsewhere close to the nearest of the places from which it can fly off freely. */
  bring(ball: RigidBody, places: readonly Vec3[]): void {
    const gaps = places.map((place) => horizontal(sub(ball.position(), place)));
    const gap = gaps.reduce((nearest, other) => (length(other) < length(nearest) ? other : nearest));
    ball.shift(sub(clampLength(gap, MAX_MISPLACEMENT), gap));
  }

  launch(ball: RigidBody, launch: Launch): void {
    ball.setVelocity(
      lerpVec(ball.linearVelocity(), velocityOf(launch), this.tuning.aimAssist),
      vec3(0, -launch.curl * this.tuning.curlSpin, 0),
    );
  }
}

const velocityOf = ({ tuning, power, aimYaw }: Launch): Vec3 => {
  const speed = lerp(tuning.minSpeed, tuning.maxSpeed, power);
  const loft = degrees(lerp(tuning.minLoft, tuning.maxLoft, power));
  const forward = rotate(rotationY(aimYaw), UNIT_Z);
  return add(scale(forward, Math.cos(loft) * speed), vec3(0, Math.sin(loft) * speed, 0));
};

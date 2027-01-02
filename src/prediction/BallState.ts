import { add, length, scale, sub, vec3, type Vec3 } from '../shared/math';

/** How a ball moves at one moment. */
export interface BallState {
  readonly position: Vec3;
  readonly velocity: Vec3;
  readonly spin: Vec3;
}

/** By how much `to` differs from `from`. */
export const differenceBetween = (from: BallState, to: BallState): BallState => ({
  position: sub(to.position, from.position),
  velocity: sub(to.velocity, from.velocity),
  spin: sub(to.spin, from.spin),
});

export const shareOf = ({ position, velocity, spin }: BallState, share: number): BallState => ({
  position: scale(position, share),
  velocity: scale(velocity, share),
  spin: scale(spin, share),
});

export const changeBy = (ball: BallState, { position, velocity, spin }: BallState): BallState => ({
  position: add(ball.position, position),
  velocity: add(ball.velocity, velocity),
  spin: add(ball.spin, spin),
});

/** The ball, or a difference between two of them, some time later if nothing happens. */
export const after = (ball: BallState, seconds: number): BallState => ({
  ...ball,
  position: add(ball.position, scale(ball.velocity, seconds)),
});

/** A ball that would be lower than that lies at this height. */
export const keepAbove = (ball: BallState, height: number): BallState => {
  const { position, velocity } = ball;
  if (position.y >= height) return ball;
  return {
    ...ball,
    position: vec3(position.x, height, position.z),
    velocity: vec3(velocity.x, Math.max(0, velocity.y), velocity.z),
  };
};

/** Metres that a difference amounts to within so many seconds. */
export const sizeOf = ({ position, velocity }: BallState, seconds: number): number =>
  length(position) + length(velocity) * seconds;

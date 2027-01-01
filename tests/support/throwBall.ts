import { IDENTITY, ZERO, type Vec3 } from '../../src/shared/math';
import { BallFlight } from '../../src/simulation/ball/BallFlight';
import type { MatchDriver } from './matchDriver';

const GRAVITY = 9.81;

/** Throws the ball so that it comes past `target` after some seconds, if nobody touches it. */
export const throwBall = ({ match, config }: MatchDriver, from: Vec3, target: Vec3, seconds: number): void => {
  const flight = new BallFlight(config.ball, GRAVITY, match.dt);
  match.ball.body.teleport({ position: from, rotation: IDENTITY });
  match.ball.body.setVelocity(flight.throwAt(from, target, seconds), ZERO);
};

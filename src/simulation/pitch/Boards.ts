import type { BallTuning, PitchTuning } from '../../config/PitchTuning';
import { vec3 } from '../../shared/math';
import type { BallMotion } from '../ball/BallFlight';

/** The boards around the pitch, for everybody who has to know where the ball goes without moving a real one. */
export class Boards {
  /** Metres from the middle of the pitch to the centre of a ball that touches the boards. */
  private readonly halfWidth: number;
  private readonly halfLength: number;

  constructor(
    { width, length, margin }: PitchTuning,
    private readonly ball: BallTuning,
  ) {
    this.halfWidth = width / 2 + margin - ball.radius;
    this.halfLength = length / 2 + margin - ball.radius;
  }

  /** What has become of a ball that would have got here if it had gone straight through the boards. */
  reflect<Ball extends BallMotion>(ball: Ball): Ball {
    const { position, velocity } = ball;
    const [x, vx] = this.bounce(position.x, velocity.x, this.halfWidth);
    const [z, vz] = this.bounce(position.z, velocity.z, this.halfLength);
    return { ...ball, position: vec3(x, position.y, z), velocity: vec3(vx, velocity.y, vz) };
  }

  /** Place and speed along one axis. */
  private bounce(place: number, speed: number, limit: number): readonly [number, number] {
    const side = Math.sign(place);
    const beyond = Math.abs(place) - limit;
    if (beyond <= 0) return [place, speed];
    if (side * speed <= 0) return [side * limit, speed];
    const { restitution } = this.ball;
    return [side * (limit - beyond * restitution), -speed * restitution];
  }
}

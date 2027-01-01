import type { GameConfig } from '../config/GameConfig';
import { ZERO, add, clamp, rotate, rotationY, vec3, type Vec3 } from '../shared/math';
import { BallFlight } from '../simulation/ball/BallFlight';
import type { FootballCharacter } from '../simulation/character/FootballCharacter';
import type { MatchSimulation } from '../simulation/MatchSimulation';

/** Seconds that the ball is on its way. */
const FLIGHT_TIME = 1.3;
/** Metres from the player to where the ball comes from: ahead, and to the side. */
const AHEAD = 8;
const ASIDE = 6;
/** Heights above the grass at which the ball reaches the player. */
const MIN_HEIGHT = 0.7;
const MAX_HEIGHT = 2;

/** Throws balls at a player who practises alone: for volleys, headers and overhead kicks. */
export class CrossTrainer {
  private readonly flight: BallFlight;

  constructor(
    private readonly match: MatchSimulation,
    private readonly player: FootballCharacter,
    private readonly config: GameConfig,
  ) {
    this.flight = new BallFlight(config.ball, config.physics.gravity, match.dt);
  }

  /** From the front left or right of where the player looks. */
  throwBall(aimYaw: number): void {
    const { position } = this.player;
    const around = (x: number, y: number, z: number) => add(position, rotate(rotationY(aimYaw), vec3(x, y, z)));
    const target = around(0, MIN_HEIGHT + Math.random() * (MAX_HEIGHT - MIN_HEIGHT), 0.3);
    this.match.resetBall(this.onPitch(around((Math.random() < 0.5 ? -1 : 1) * ASIDE, 0, AHEAD)));
    const { body } = this.match.ball;
    body.setVelocity(this.flight.throwAt(body.position(), target, FLIGHT_TIME), ZERO);
  }

  private onPitch({ x, z }: Vec3): Vec3 {
    const { width, length } = this.config.pitch;
    return vec3(clamp(x, -width / 2, width / 2), 0, clamp(z, -length / 2, length / 2));
  }
}

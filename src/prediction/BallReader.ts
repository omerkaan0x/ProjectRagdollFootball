import type { PredictionTuning } from '../config/PredictionTuning';
import { add, distance, scale, sub, vec3, type Vec3 } from '../shared/math';
import type { CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
import type { Foresight } from './Foresight';

/** Metres by which another player has to be closer to the ball to count as the one who has it. */
const RIVAL_MARGIN = 0.3;
/** m/s by which a ball is faster than the player when it has been sent away and not just touched. */
const SENT_AWAY_SPEED = 5;

/** Reads from a state of the server what is going on between a player and the ball. */
export class BallReader {
  constructor(
    private readonly tuning: PredictionTuning,
    private readonly foresight: Foresight,
  ) {}

  /** Whether the player has the ball, or is the one who will get it next. */
  hasBall({ ball, characters, owner }: SimulationSnapshot, id: string): boolean {
    const { ballReach } = this.tuning;
    const player = characters.find((character) => character.id === id);
    if (!player) return false;
    const gap = gapBetween(ball.position, pelvisOf(player));
    if (gap > ballReach) return false;
    // Nobody else can touch it then, no matter how close they are.
    if (owner === id) return true;
    const others = characters.filter((character) => character !== player);
    const othersGap = Math.min(...others.map((other) => gapBetween(ball.position, pelvisOf(other))));
    if (gap > othersGap + RIVAL_MARGIN) return false;
    return othersGap > ballReach || !this.isSlipping(ball, player);
  }

  /** Whether the ball has been struck, seen from the player. */
  isSentAway({ ball }: SimulationSnapshot, id: string): boolean {
    return distance(ball.velocity, this.foresight.velocityOf(id)) > SENT_AWAY_SPEED;
  }

  /** Whether the ball is about to get out of the player's reach. */
  private isSlipping({ position, velocity }: SimulationSnapshot['ball'], player: CharacterSnapshot): boolean {
    const way = scale(sub(velocity, this.foresight.velocityOf(player.id)), this.tuning.slipTime);
    return gapBetween(add(position, way), pelvisOf(player)) > this.tuning.ballReach;
  }
}

/** Metres between a ball and the ground below a player. */
export const gapBetween = (ball: Vec3, { x, z }: Vec3): number => distance(ball, vec3(x, 0, z));

const pelvisOf = ({ parts }: CharacterSnapshot): Vec3 => parts[0]!.position;

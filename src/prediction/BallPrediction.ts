import type { PredictionTuning } from '../config/PredictionTuning';
import { add, distance, length, scale, smoothstep, sub, vec3, type Transform, type Vec3 } from '../shared/math';
import type { BallSnapshot, CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
import { BallGlide } from './BallGlide';
import type { Foresight } from './Foresight';
import type { PlayerPrediction } from './PlayerPrediction';
import type { PredictedWorld } from './PredictedWorld';
import type { PredictionRecord } from './PredictionHistory';
import { Tracked } from './Tracked';

/** Metres between two answers of the server that no ball can roll: it was put there, like after a goal. */
const TELEPORT_DISTANCE = 3;
/** Metres by which another player has to be closer to the ball to count as the one who has it. */
const RIVAL_MARGIN = 0.3;
/** Seconds by which a shot may leave the foot earlier or later on the server and still be the same shot. */
const TIMING_TOLERANCE = 0.15;
/** m/s by which the server's ball may fly differently and still be the same shot. Any more and somebody has met it. */
const SHOT_TOLERANCE = 4;
/** m/s below which a shot is over. From then on it makes no difference which ball is shown. */
const SHOT_END_SPEED = 3;
/** m/s by which a ball is faster than the player when it has been sent away and not just touched. */
const SENT_AWAY_SPEED = 5;
/** Seconds of its way in which a shot can still be met before the player learns of it. */
const CONTESTED_TIME = 0.2;

/**
 * A ball that flies away after a strike of the player.
 * - `contested`: somebody else may have met it, and the server has not answered yet.
 * - `clear`: nobody has met it as far as is known.
 */
type Shot = 'none' | 'contested' | 'clear';

/**
 * Keeps the predicted ball close to the one on the server.
 * As long as the player has the ball in both versions, it is left alone: only the feet move it, and it goes
 * wherever the player is moved. Once the server says that somebody else has it, that is believed at once. A shot is shown until the server tells of somebody who has met it; when that is likely,
 * it is shown more slowly so that it has less far to come back. In every other case the server's ball wins.
 */
export class BallPrediction {
  readonly position = new Tracked();
  readonly velocity = new Tracked();
  readonly spin = new Tracked();
  private weight = 0;
  private doubt = 0;
  private contacts = 0;
  /** The first command after the last contact for which the server should agree about it. */
  private judgedFrom = -Infinity;
  /** The player was the last one to play the ball. */
  private isOwnBall = false;
  /** The player has the ball on the server. */
  private isOwner = false;
  /** Somebody else has the ball on the server. */
  private isTaken = false;
  /** The first command for which the server should agree that the player has won the ball off somebody. */
  private wonFrom = -Infinity;
  private shot: Shot = 'none';
  /** The last command that the server has answered. */
  private answered = 0;
  /** Metres between the two versions of the ball while another player is next to it. */
  private drift = 0;
  private lastServerBall: BallSnapshot | null = null;
  private readonly glide: BallGlide;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
    private readonly player: PlayerPrediction,
    private readonly foresight: Foresight,
  ) {
    this.glide = new BallGlide(tuning.ballGlideTime, world.ballRadius);
  }

  /** 0 = show the server's ball, 1 = show the predicted one. */
  get visibility(): number {
    return smoothstep(0, 1, this.weight);
  }

  /** Whether the ball has to be left alone because it belongs to somebody else. */
  get isOfOther(): boolean {
    return this.isTaken;
  }

  /** Whether the ball lies at the feet of the predicted player and is theirs to play. */
  get isAtFeet(): boolean {
    const { player, ball } = this.world;
    if (!player || this.isTaken) return false;
    return gapBetween(ball.position, player.ragdoll.part('pelvis').position()) < this.tuning.ballReach;
  }

  /** The predicted ball as it should look on the screen. */
  get picture(): Transform {
    const { position, rotation } = this.world.ball;
    return { position: this.glide.shown(position), rotation };
  }

  reset(): void {
    this.weight = 0;
    this.isOwnBall = false;
    this.isOwner = this.isTaken = false;
    this.shot = 'none';
    this.drift = 0;
    this.judgedFrom = this.wonFrom = -Infinity;
    this.glide.reset();
    this.lastServerBall = null;
  }

  /** Looks at what the step for command `sequence` did. `view` is the picture of the server's version. */
  advance(sequence: number, view: SimulationSnapshot | null, dt: number): void {
    const { player, ball } = this.world;
    const contacts = player?.ballContacts ?? 0;
    if (contacts > this.contacts) {
      this.isOwnBall = true;
      // Only the server knows whether a tackle has won the ball.
      const isShot = player!.hasJustStruckBall && !player!.hasJustWonBall;
      this.judgedFrom = sequence + (isShot ? this.tuning.strikeGrace : this.tuning.contactGrace);
      // Until the answer comes, the tackle counts as a success.
      if (this.isTaken || player!.hasJustWonBall) this.wonFrom = this.judgedFrom;
      this.isTaken = false;
      this.shot = !isShot ? 'none' : this.isContested((sequence - this.answered) * dt) ? 'contested' : 'clear';
    }
    this.contacts = contacts;
    if (length(ball.velocity) < SHOT_END_SPEED) this.shot = 'none';
    if (this.shot === 'contested') this.glide.fallBehind(ball.velocity, this.tuning.contestedPace, dt);
    else this.glide.catchUp(dt);
    const change = dt / this.tuning.ballFadeTime;
    this.weight = this.isInCharge(view) ? Math.min(1, this.weight + change) : Math.max(0, this.weight - change);
  }

  compare(snapshot: SimulationSnapshot, record: PredictionRecord | null, elapsed: number): void {
    const { ball: server } = snapshot;
    const wasPutElsewhere = this.isTeleport(server, elapsed);
    this.lastServerBall = server;
    this.isOwner = snapshot.owner !== null && snapshot.owner === this.world.player?.id;
    if (!record || wasPutElsewhere) {
      this.follow(server);
      if (wasPutElsewhere) this.reset();
      this.isTaken = this.belongsToOther(snapshot);
      return;
    }
    this.answered = record.sequence;
    this.isTaken = this.belongsToOther(snapshot) && record.sequence >= this.wonFrom;
    if (this.isTaken) this.isOwnBall = false;
    const predicted = this.position.read(record.ball);
    this.drift = this.isNextToOther(snapshot) ? distance(server.position, predicted) : 0;
    // The server may meet the ball a little earlier or later. Judge the result, not the moment.
    const isTooEarly = record.sequence < this.judgedFrom;
    const hasLeft = this.shot !== 'none' && !isTooEarly;
    const isAtFeet = !hasLeft && gapBetween(predicted, this.player.track.read(record.player)) < this.tuning.ballReach;
    if (!this.isTaken && isAtFeet && this.hasBall(snapshot)) {
      this.doubt = 0;
      return;
    }
    this.doubt += elapsed;
    const mayStillAgree = (isAtFeet || isTooEarly) && !this.isTaken;
    if (mayStillAgree && this.doubt < this.patience(snapshot, isTooEarly)) return;
    const offset = sub(server.position, predicted);
    const velocityChange = sub(server.velocity, this.velocity.read(record.ballVelocity));
    const isSomewhereElse = length(offset) > this.tuning.ballReach + length(server.velocity) * TIMING_TOLERANCE;
    if (isSomewhereElse && this.isNextToOther(snapshot)) this.isOwnBall = false;
    if (!this.isOwnBall || length(velocityChange) > SHOT_TOLERANCE) this.shot = 'none';
    else if (hasLeft) this.shot = 'clear';
    this.correct(offset, velocityChange, sub(server.spin, this.spin.read(record.ballSpin)));
  }

  /** Without a prediction to compare with, the server's ball is taken as it is. */
  private follow(server: BallSnapshot): void {
    const { position, velocity, spin } = this.world.ball;
    this.correct(sub(server.position, position), sub(server.velocity, velocity), sub(server.spin, spin));
  }

  private correct(offset: Vec3, velocityChange: Vec3, spinChange: Vec3): void {
    const { position, velocity, spin } = this.world.ball;
    this.position.correct(offset);
    this.velocity.correct(velocityChange);
    this.spin.correct(spinChange);
    this.world.placeBall(add(position, offset), add(velocity, velocityChange), add(spin, spinChange));
    this.glide.compensate(offset, velocityChange);
  }

  private isTeleport({ position }: BallSnapshot, elapsed: number): boolean {
    const last = this.lastServerBall;
    if (!last) return false;
    return distance(position, last.position) > TELEPORT_DISTANCE + length(last.velocity) * elapsed;
  }

  /** Whether the player, and nobody else, decides what the ball does next. */
  private isInCharge(view: SimulationSnapshot | null): boolean {
    const { player, ball } = this.world;
    if (!view || !player || !this.player.isPredicting) return false;
    if (this.isTaken) return false;
    // The server's ball is shown a little late. Changing to it now would pull the shot back.
    if (this.shot !== 'none') return true;
    const ownGap = gapBetween(ball.position, player.ragdoll.part('pelvis').position());
    if (this.isOwner) return ownGap < this.tuning.ballReach || this.isOwnBall;
    const rivalGap = this.rivalGap(view.ball.position, view.characters, player.id);
    if (ownGap < this.tuning.ballReach) return ownGap < rivalGap + RIVAL_MARGIN;
    if (rivalGap < this.tuning.ballReach) this.isOwnBall = false;
    return this.isOwnBall;
  }

  /** Whether the strike of this moment may well look different on the server, which answers `delay` seconds later. */
  private isContested(delay: number): boolean {
    const { player, ball } = this.world;
    if (this.drift > this.tuning.contestDrift) return true;
    const way = scale(ball.velocity, CONTESTED_TIME);
    return this.foresight.gapToPath(ball.position, way, delay, player!.id) < this.tuning.contestRange;
  }

  private belongsToOther({ owner }: SimulationSnapshot): boolean {
    return owner !== null && owner !== this.world.player?.id;
  }

  /** Whether the own player has the ball on the server, or is the one who will get it next. */
  private hasBall(snapshot: SimulationSnapshot): boolean {
    const { ball, characters } = snapshot;
    const own = characters.find(({ id }) => id === this.world.player?.id);
    if (!own) return false;
    const gap = gapBetween(ball.position, pelvisOf(own));
    if (gap > this.tuning.ballReach) return false;
    // Nobody else can touch it then, no matter how close they are.
    if (this.isOwner) return true;
    if (gap > this.rivalGap(ball.position, characters, own.id) + RIVAL_MARGIN) return false;
    return !this.isNextToOther(snapshot) || !this.isSlipping(ball, own);
  }

  /**
   * Seconds for which the server may say that the player has lost the ball until that is believed. A strike that has
   * met the ball on the server only will not meet it here any more, so the ball has to leave at once.
   */
  private patience({ ball, characters }: SimulationSnapshot, isTooEarly: boolean): number {
    const { maxBallDoubt, strikeGrace } = this.tuning;
    const own = characters.find(({ id }) => id === this.world.player?.id);
    if (isTooEarly || !own) return maxBallDoubt;
    const isSentAway = distance(ball.velocity, this.foresight.velocityOf(own.id)) > SENT_AWAY_SPEED;
    return isSentAway ? strikeGrace * this.world.dt : maxBallDoubt;
  }

  /** Whether the ball on the server is about to get out of the player's reach. */
  private isSlipping(ball: BallSnapshot, own: CharacterSnapshot): boolean {
    const way = scale(sub(ball.velocity, this.foresight.velocityOf(own.id)), this.tuning.slipTime);
    return gapBetween(add(ball.position, way), pelvisOf(own)) > this.tuning.ballReach;
  }

  /** Whether somebody else could play the ball on the server. */
  private isNextToOther({ ball, characters }: SimulationSnapshot): boolean {
    return this.rivalGap(ball.position, characters, this.world.player?.id) < this.tuning.ballReach;
  }

  private rivalGap(ball: Vec3, characters: readonly CharacterSnapshot[], ownId: string | undefined): number {
    const rivals = characters.filter(({ id }) => id !== ownId);
    return Math.min(...rivals.map((rival) => gapBetween(ball, pelvisOf(rival))));
  }
}

const pelvisOf = ({ parts }: CharacterSnapshot): Vec3 => parts[0]!.position;

/** Between the ball and the ground below a player. */
const gapBetween = (ball: Vec3, { x, z }: Vec3): number => distance(ball, vec3(x, 0, z));

import type { PredictionTuning } from '../config/PredictionTuning';
import { ZERO, dampFactor, distance, horizontal, length, scale, sub } from '../shared/math';
import type { BallSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
import { gapBetween, type BallReader } from './BallReader';
import { differenceBetween, shareOf, type BallState } from './BallState';
import type { GlidingPlace } from './GlidingPlace';
import type { PredictedBall } from './PredictedBall';
import type { PredictedWorld } from './PredictedWorld';
import type { Correction, PlayerPrediction } from './PlayerPrediction';

/** Metres between two answers of the server that no ball can roll: it was put there, like after a goal. */
const TELEPORT_DISTANCE = 3;
/** m/s below which a shot is over. */
const SHOT_END_SPEED = 3;

/**
 * Keeps the predicted ball close to the one on the server. It is the ball of this moment: what the server tells is
 * older, and everything that has happened here since then is added to it.
 * As long as the player has the ball in both versions, the feet move it, and small differences are made up gently. In
 * every other case the server's ball wins, unless the server may still be about to agree with what the player has done.
 */
export class BallPrediction {
  /** Seconds for which the two versions have disagreed. */
  private doubt = 0;
  private contacts = 0;
  /** The command with the last contact. */
  private lastContact = -Infinity;
  /** The first command after the last contact for which the server should agree about it. */
  private judgedFrom = -Infinity;
  /** The first command for which the server should agree that the player has won the ball off somebody. */
  private wonFrom = -Infinity;
  /** Somebody else has the ball on the server. */
  private isTaken = false;
  /** The ball flies away after a strike of the player. */
  private hasShot = false;
  private lastServerBall: BallSnapshot | null = null;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
    private readonly ball: PredictedBall,
    private readonly player: PlayerPrediction,
    private readonly reader: BallReader,
  ) {}

  get picture(): GlidingPlace {
    return this.ball.picture;
  }

  /** Whether the ball has to be left alone because it belongs to somebody else. */
  get isOfOther(): boolean {
    return this.isTaken;
  }

  /** The next ball has nothing to do with the last one. */
  reset(): void {
    this.ball.reset();
    this.isTaken = this.hasShot = false;
    this.lastContact = this.judgedFrom = this.wonFrom = -Infinity;
    this.lastServerBall = null;
  }

  /** The player has been moved. A ball at the feet keeps its place there, on the screen as well. */
  goAlong({ step, isAtOnce }: Correction): void {
    const way = this.isAtFeet ? step : ZERO;
    if (length(way) > 0) this.ball.shift(way);
    if (isAtOnce) this.picture.compensate(way);
    this.picture.carry(isAtOnce ? ZERO : scale(way, 1 / this.world.dt));
  }

  /** Looks at what the step for command `sequence` did. */
  advance(sequence: number, dt: number): void {
    const { player, ball } = this.world;
    const contacts = player?.ballContacts ?? 0;
    if (contacts > this.contacts) {
      // Only the server knows whether a tackle has won the ball.
      this.hasShot = player!.hasJustStruckBall && !player!.hasJustWonBall;
      this.lastContact = sequence;
      this.judgedFrom = sequence + (this.hasShot ? this.tuning.strikeGrace : this.tuning.contactGrace);
      // Until the answer comes, the tackle counts as a success.
      if (this.isTaken || player!.hasJustWonBall) this.wonFrom = this.judgedFrom;
      this.isTaken = false;
    }
    this.contacts = contacts;
    if (length(ball.velocity) < SHOT_END_SPEED) this.hasShot = false;
    if (this.hasShot) this.letOthersCatch();
    this.ball.advance(sequence, dt);
  }

  /** `answered`: the last command that the server had carried out then, or `null` if there was none yet. */
  compare(snapshot: SimulationSnapshot, answered: number | null, elapsed: number): void {
    const { ball: server, owner } = snapshot;
    const predicted = answered === null ? null : this.ball.stateAfter(answered);
    const canCompare = predicted !== null && this.hasMovedTo(server, elapsed);
    this.lastServerBall = server;
    const isOfOther = owner !== null && owner !== this.world.player?.id;
    this.isTaken = isOfOther && (!canCompare || answered! >= this.wonFrom);
    if (canCompare) {
      this.judge(snapshot, answered!, predicted, elapsed);
      return;
    }
    this.hasShot = false;
    this.ball.startFrom(server, answered);
  }

  /** Whether the ball lies at the feet of the predicted player and is theirs to play. */
  private get isAtFeet(): boolean {
    const { player, ball } = this.world;
    if (!player || this.isTaken) return false;
    return gapBetween(ball.position, player.ragdoll.part('pelvis').position()) < this.tuning.ballReach;
  }

  /** Hardly any shot gets past the feet of somebody it comes close to. The server tells when one does. */
  private letOthersCatch(): void {
    const catcher = this.world.otherWithin(this.tuning.catchingReach);
    if (!catcher) return;
    this.hasShot = false;
    this.world.placeBall(this.world.ball.position, catcher.velocity, ZERO);
  }

  private judge(snapshot: SimulationSnapshot, answered: number, predicted: BallState, elapsed: number): void {
    const { player } = this.world;
    // The server may meet the ball a little earlier or later. Judge the result, not the moment.
    const isTooEarly = answered < this.judgedFrom;
    // The player has met the ball here only, and would now run after it instead of going where the keys say.
    if (player && snapshot.owner !== player.id && !isTooEarly) player.forgetTouch();
    const isAtFeet = (!this.hasShot || isTooEarly) && this.wasAtFeet(answered, predicted);
    if (!this.isTaken && isAtFeet && player && this.reader.hasBall(snapshot, player.id)) {
      this.doubt = 0;
      // What the player still has to be moved takes the ball along.
      const position = sub(snapshot.ball.position, this.player.remaining);
      this.keepInStep({ ...snapshot.ball, position }, answered, predicted, elapsed);
      return;
    }
    this.doubt += elapsed;
    const mayStillAgree = (isAtFeet || isTooEarly) && !this.isTaken;
    if (mayStillAgree && this.doubt < this.patienceWith(snapshot, isTooEarly)) return;
    this.agreeWith(snapshot.ball, answered, predicted);
  }

  /**
   * Both versions of the player have the ball. As long as both balls do the same, only the feet move them. But a
   * difference grows with every touch, and because the player runs after the ball, so does the one between the players.
   */
  private keepInStep(server: BallState, answered: number, predicted: BallState, elapsed: number): void {
    const { strikeGrace, ballTolerance, ballSyncTime, maxBallOffset, touchTolerance } = this.tuning;
    const difference = differenceBetween(predicted, server);
    const position = horizontal(difference.position);
    const isBeforeTouch = answered < this.lastContact + strikeGrace;
    // A foot has met the ball in one of the two versions only.
    const isMissingTouch = !isBeforeTouch && length(difference.velocity) > touchTolerance;
    if (isMissingTouch || length(position) > maxBallOffset) {
      this.agreeWith(server, answered, predicted);
      if (isMissingTouch) this.world.takeOverBall();
      return;
    }
    if (length(position) < ballTolerance) return;
    // A touch gives the ball a new speed, so the one from before it does not matter any more.
    const missing = isBeforeTouch ? { position, velocity: ZERO, spin: ZERO } : { ...difference, position };
    this.ball.change(answered, shareOf(missing, dampFactor(1 / ballSyncTime, elapsed)));
  }

  /** The server's ball wins. */
  private agreeWith(server: BallState, answered: number, predicted: BallState): void {
    // Nobody can have met a ball that belonged to somebody else or was somewhere else.
    const wasOutOfReach = this.isTaken || distance(server.position, predicted.position) > this.tuning.maxBallOffset;
    // Somebody was in the way of the shot. What happens next is up to them.
    if (distance(server.velocity, predicted.velocity) > this.tuning.touchTolerance) this.hasShot = false;
    this.ball.agreeWith(answered, server, !wasOutOfReach || this.lastContact <= answered);
  }

  /** Whether the ball has come from where it was before, and has not been put there. */
  private hasMovedTo({ position }: BallSnapshot, elapsed: number): boolean {
    const last = this.lastServerBall;
    if (!last) return false;
    return distance(position, last.position) < TELEPORT_DISTANCE + length(last.velocity) * elapsed;
  }

  /** Whether the ball was at the feet of the predicted player after that command. */
  private wasAtFeet(answered: number, { position }: BallState): boolean {
    const place = this.player.placeAfter(answered);
    return place !== null && gapBetween(position, place) < this.tuning.ballReach;
  }

  /**
   * Seconds for which the server may say that the player has lost the ball until that is believed. A strike that has
   * met the ball on the server only will not meet it here any more, so the ball has to leave at once.
   */
  private patienceWith(snapshot: SimulationSnapshot, isTooEarly: boolean): number {
    const { maxBallDoubt, strikeGrace } = this.tuning;
    const { player } = this.world;
    const isSentAway = !isTooEarly && player !== null && this.reader.isSentAway(snapshot, player.id);
    return isSentAway ? strikeGrace * this.world.dt : maxBallDoubt;
  }
}

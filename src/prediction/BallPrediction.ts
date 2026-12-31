import type { PredictionTuning } from '../config/PredictionTuning';
import { ZERO, add, distance, length, scale, sub, vec3, type Transform, type Vec3 } from '../shared/math';
import type { BallSnapshot, CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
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

/**
 * Keeps the predicted ball close to the one on the server.
 * As long as the player has the ball in both versions, it is left alone: only the feet move it, and it goes
 * wherever the player is moved. In every other case the server's ball wins.
 */
export class BallPrediction {
  readonly position = new Tracked();
  readonly velocity = new Tracked();
  readonly spin = new Tracked();
  private weight = 0;
  private doubt = 0;
  private contacts = 0;
  private lastContact = -Infinity;
  /** The player was the last one to play the ball. */
  private isOwnBall = false;
  private lastServerBall: BallSnapshot | null = null;
  /** What the picture still lags behind after a correction. */
  private glide: Vec3 = ZERO;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
    private readonly player: PlayerPrediction,
  ) {}

  /** 0 = show the server's ball, 1 = show the predicted one. */
  get visibility(): number {
    return this.weight;
  }

  /** Whether the ball lies at the feet of the predicted player. */
  get isAtFeet(): boolean {
    const { player, ball } = this.world;
    return player !== null && gapBetween(ball.position, player.ragdoll.part('pelvis').position()) < this.tuning.ballReach;
  }

  /** The predicted ball as it should look on the screen. */
  get picture(): Transform {
    const { position, rotation } = this.world.ball;
    return { position: add(position, this.glide), rotation };
  }

  reset(): void {
    this.weight = 0;
    this.isOwnBall = false;
    this.lastContact = -Infinity;
    this.glide = ZERO;
    this.lastServerBall = null;
  }

  /** Looks at what the step for command `sequence` did. `view` is the picture of the server's version. */
  advance(sequence: number, view: SimulationSnapshot | null, dt: number): void {
    const contacts = this.world.player?.ballContacts ?? 0;
    if (contacts > this.contacts) {
      this.lastContact = sequence;
      this.isOwnBall = true;
    }
    this.contacts = contacts;
    this.glide = scale(this.glide, Math.exp(-dt / this.tuning.ballGlideTime));
    const change = dt / this.tuning.ballFadeTime;
    this.weight = this.isInCharge(view) ? Math.min(1, this.weight + change) : Math.max(0, this.weight - change);
  }

  compare({ ball: server, characters }: SimulationSnapshot, record: PredictionRecord | null, elapsed: number): void {
    const wasPutElsewhere = this.isTeleport(server, elapsed);
    this.lastServerBall = server;
    if (!record || wasPutElsewhere) {
      this.follow(server);
      if (wasPutElsewhere) this.reset();
      return;
    }
    const predicted = this.position.read(record.ball);
    const isAtFeet = gapBetween(predicted, this.player.track.read(record.player)) < this.tuning.ballReach;
    if (isAtFeet && this.hasBall(server.position, characters)) {
      this.doubt = 0;
      return;
    }
    this.doubt += elapsed;
    // The server may meet the ball a little earlier or later. Judge the result, not the moment.
    const isTooEarly = record.sequence < this.lastContact + this.tuning.contactGrace;
    if ((isAtFeet || isTooEarly) && this.doubt < this.tuning.maxBallDoubt) return;
    const offset = sub(server.position, predicted);
    if (length(offset) > this.tuning.ballReach + length(server.velocity) * TIMING_TOLERANCE) this.isOwnBall = false;
    this.correct(
      offset,
      sub(server.velocity, this.velocity.read(record.ballVelocity)),
      sub(server.spin, this.spin.read(record.ballSpin)),
    );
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
    this.glide = sub(this.glide, offset);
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
    const ownGap = gapBetween(ball.position, player.ragdoll.part('pelvis').position());
    const rivalGap = this.rivalGap(view.ball.position, view.characters, player.id);
    if (ownGap < this.tuning.ballReach) return ownGap < rivalGap + RIVAL_MARGIN;
    if (rivalGap < this.tuning.ballReach) this.isOwnBall = false;
    return this.isOwnBall;
  }

  /** Whether the ball belongs to the own player on the server. */
  private hasBall(ball: Vec3, characters: readonly CharacterSnapshot[]): boolean {
    const id = this.world.player?.id;
    const owner = characters.find((character) => character.id === id);
    if (!owner) return false;
    const gap = gapBetween(ball, pelvisOf(owner));
    return gap < this.tuning.ballReach && gap < this.rivalGap(ball, characters, owner.id) + RIVAL_MARGIN;
  }

  private rivalGap(ball: Vec3, characters: readonly CharacterSnapshot[], ownId: string): number {
    const rivals = characters.filter(({ id }) => id !== ownId);
    return Math.min(...rivals.map((rival) => gapBetween(ball, pelvisOf(rival))));
  }
}

const pelvisOf = ({ parts }: CharacterSnapshot): Vec3 => parts[0]!.position;

/** Between the ball and the ground below a player. */
const gapBetween = (ball: Vec3, { x, z }: Vec3): number => distance(ball, vec3(x, 0, z));
